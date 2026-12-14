import { readFileSync } from "node:fs";
import path from "node:path";
import { count, eq } from "drizzle-orm";
import { afterEach, describe, expect, it } from "vitest";
import { POSTS } from "@/content/blog";
import { POLICIES } from "@/content/policies";
import { collections, pages, posts, products } from "@/db/schema";
import { seed } from "@/db/seed";
import { SEED_COLLECTIONS, SEED_PRODUCTS } from "@/db/seed-data/catalog";
import { MIGRATIONS, migrationFiles, testDb } from "./helpers/db";

// Every database (production, local development, tests) gets the migrations
// first, then the seed on first use (src/db/index.ts). These tests guard that a
// new D1 database gets the whole starter content, within D1's limits.

let dispose: (() => Promise<void>) | undefined;
afterEach(async () => {
  await dispose?.();
  dispose = undefined;
});

async function freshDb() {
  const t = await testDb();
  dispose = t.dispose;
  return t.db;
}

describe("database setup", () => {
  it("gives a new database the whole starter catalog", async () => {
    const db = await freshDb();
    await seed(db);

    const rows = await db.select({ slug: products.slug, status: products.status }).from(products);
    expect(rows.map((r) => r.slug).sort()).toEqual(SEED_PRODUCTS.map((p) => p.slug).sort());
    expect(rows.find((r) => r.slug === "aozora")?.status).toBe("draft");
    expect(rows.filter((r) => r.status === "published").length).toBe(SEED_PRODUCTS.filter((p) => !p.draft).length);

    expect((await db.select({ n: count() }).from(collections))[0]!.n).toBe(SEED_COLLECTIONS.length);
    expect((await db.select({ n: count() }).from(posts))[0]!.n).toBe(POSTS.length);
    const pageSlugs = (await db.select({ slug: pages.slug }).from(pages)).map((p) => p.slug).sort();
    expect(pageSlugs).toEqual(POLICIES.map((p) => p.slug).sort());
    expect(pageSlugs).toContain("legal-notice");
  });

  it("reads back JSON, dates and booleans as they were written", async () => {
    const db = await freshDb();
    await seed(db);
    const [sora] = await db.select().from(products).where(eq(products.slug, "sora"));
    expect(sora!.tagline.es).toBeTypeOf("string");
    expect(sora!.photos.length).toBe(5);
    expect(sora!.createdAt).toBeInstanceOf(Date);
    expect(Math.abs(sora!.createdAt.getTime() - Date.now())).toBeLessThan(60_000);
    expect(sora!.forHer).toBeTypeOf("boolean");
  });

  it("never brings back what was deleted in the admin panel", async () => {
    const db = await freshDb();
    await seed(db);
    await db.delete(products).where(eq(products.slug, "sora"));
    await db.delete(pages).where(eq(pages.slug, "privacy-policy"));
    await seed(db);

    expect(await db.select().from(products).where(eq(products.slug, "sora"))).toHaveLength(0);
    expect(await db.select().from(pages).where(eq(pages.slug, "privacy-policy"))).toHaveLength(0);
    expect((await db.select({ n: count() }).from(products))[0]!.n).toBe(SEED_PRODUCTS.length - 1);
  });

  it("orders migrations by time, as they're applied", () => {
    const journal = JSON.parse(readFileSync(path.join(MIGRATIONS, "meta", "_journal.json"), "utf8")) as { entries: { tag: string; when: number }[] };
    const backwards = journal.entries.filter((e, i) => i > 0 && e.when <= journal.entries[i - 1]!.when).map((e) => e.tag);
    expect(backwards).toEqual([]);
  });

  it("lists every migration file in the journal", () => {
    const journal = JSON.parse(readFileSync(path.join(MIGRATIONS, "meta", "_journal.json"), "utf8")) as { entries: { tag: string }[] };
    expect(journal.entries.map((e) => e.tag).sort()).toEqual(migrationFiles().map((f) => f.replace(/\.sql$/, "")));
  });
});
