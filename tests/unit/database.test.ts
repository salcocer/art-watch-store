import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { count, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { POSTS } from "@/content/blog";
import { POLICIES } from "@/content/policies";
import { collections, pages, posts, products } from "@/db/schema";
import { seed } from "@/db/seed";
import { SEED_COLLECTIONS, SEED_PRODUCTS } from "@/db/seed-data/catalog";
import { MIGRATIONS, migrateRest, testDb } from "./helpers/db";

// Production and local development both run every migration first, then the seed
// (src/db/index.ts). These tests guard that order: a new database must get the
// whole starter catalog, and an existing one must get what later migrations add.

describe("database setup", () => {
  it("gives a new database the whole starter catalog", async () => {
    const { db } = await testDb();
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

  it("never brings back what was deleted in the admin panel", async () => {
    const { db } = await testDb();
    await seed(db);
    await db.delete(products).where(eq(products.slug, "sora"));
    await db.delete(pages).where(eq(pages.slug, "privacy-policy"));
    await seed(db);

    expect(await db.select().from(products).where(eq(products.slug, "sora"))).toHaveLength(0);
    expect(await db.select().from(pages).where(eq(pages.slug, "privacy-policy"))).toHaveLength(0);
    expect((await db.select({ n: count() }).from(products))[0]!.n).toBe(SEED_PRODUCTS.length - 1);
  });

  it("adds Aozora and the Aviso legal to a database filled before they existed", async () => {
    // State after migration 0002, with a catalog and policy pages already in place.
    const { client, db } = await testDb(3);
    await client.query(`INSERT INTO products (slug, name, kind, price_cents, tagline, description, photos, art) VALUES ('sora', 'Sora', 'watch', 11900, '{}', '{}', '[]', '{}')`);
    await client.query(`INSERT INTO pages (slug, title, sub, sections) VALUES ('privacy-policy', '{}', '{}', '[]')`);
    await migrateRest(db);

    const slugs = (await db.select({ slug: products.slug }).from(products)).map((r) => r.slug).sort();
    expect(slugs).toEqual(["aozora", "sora"]);
    const [legal] = await db.select().from(pages).where(eq(pages.slug, "legal-notice"));
    expect(legal?.title).toEqual(POLICIES.find((p) => p.slug === "legal-notice")!.title);
  });

  it("applies later migrations to a database that already had the earlier ones", async () => {
    // A database migrated up to 0007 (like every local database before 0008 existed).
    const { client, db } = await testDb(8);
    await seed(db);
    await migrateRest(db);

    const tables = await client.query<{ name: string }>(`SELECT to_regclass('rate_limits')::text AS name`);
    expect(tables.rows[0]?.name).toBe("rate_limits");
    expect(await db.select().from(pages).where(eq(pages.slug, "legal-notice"))).toHaveLength(1);
  });

  it("re-runs 0008 and 0009 harmlessly on databases that applied them under their old timestamps", async () => {
    // New databases made before the fix recorded 0008/0009 with times older than 0007's.
    const { client, db } = await testDb();
    await seed(db);
    await client.query(`UPDATE drizzle.__drizzle_migrations SET created_at = created_at - 3600000 WHERE id IN (SELECT id FROM drizzle.__drizzle_migrations ORDER BY id DESC LIMIT 2)`);
    await migrateRest(db);
    expect(await db.select().from(pages).where(eq(pages.slug, "legal-notice"))).toHaveLength(1);
  });

  it("orders migrations by time, as drizzle applies them", () => {
    // Drizzle skips a migration whose timestamp is older than the last one applied,
    // so a hand-written or edited "when" must never go backwards.
    const journal = JSON.parse(readFileSync(path.join(MIGRATIONS, "meta", "_journal.json"), "utf8")) as { entries: { tag: string; when: number }[] };
    const backwards = journal.entries.filter((e, i) => i > 0 && e.when <= journal.entries[i - 1]!.when).map((e) => e.tag);
    expect(backwards).toEqual([]);
  });

  it("lists every migration file in the journal", () => {
    const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).map((f) => f.replace(/\.sql$/, "")).sort();
    const journal = JSON.parse(readFileSync(path.join(MIGRATIONS, "meta", "_journal.json"), "utf8")) as { entries: { tag: string }[] };
    expect(journal.entries.map((e) => e.tag).sort()).toEqual(files);
  });
});
