import { count } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import { POSTS } from "@/content/blog";
import { POLICIES } from "@/content/policies";
import { insertEach } from "./batch";
import type { DB } from "./index";
import { collections, pages, posts, products } from "./schema";
import { PHOTO_SLOTS } from "@/lib/photo-slots";
import { SEED_COLLECTIONS, SEED_PRODUCTS } from "./seed-data/catalog";

// Fills empty tables with the store's starting content. Tables that already
// have rows are left alone, so edits made in the admin panel are never undone.
// Migrations run before this, so a migration that adds rows to one of these
// tables must only do it when the table already has rows (WHERE EXISTS ...), and
// the row must also be added here. Otherwise a new database skips the seed.
// Rows go in one statement each (insertEach): D1 allows 100 bound values per statement.

const cents = (euros: number) => Math.round(euros * 100);

export async function seed(db: DB) {
  const isEmpty = async (table: SQLiteTable) => ((await db.select({ n: count() }).from(table))[0]?.n ?? 0) === 0;

  if (await isEmpty(products)) {
    await insertEach(
      db,
      products,
        SEED_PRODUCTS.map((p, i) => ({
          slug: p.slug,
          name: p.name,
          kind: p.kind,
          theme: p.theme ?? null,
          tag: p.tag ?? null,
          badges: p.badges ?? [],
          forHer: p.forHer ?? false,
          priceCents: cents(p.price),
          compareAtCents: p.compareAt ? cents(p.compareAt) : null,
          stock: p.stock ?? null,
          edition: p.edition ?? null,
          tagline: p.tagline,
          description: p.description,
          // Five photos fill the five standard slots, in order.
          photos: (p.photos ?? []).map((url, i) => (p.photos?.length === PHOTO_SLOTS.length ? { url, slot: PHOTO_SLOTS[i]!.key } : { url })),
          art: p.art,
          status: p.draft ? ("draft" as const) : undefined,
          baseModel: p.description.es.includes("correa de piel") ? "leather" : p.description.es.includes("brazalete de acero") ? "steel" : null,
          sort: i,
        })),
    );
  }

  if (await isEmpty(collections)) {
    await insertEach(
      db,
      collections,
        SEED_COLLECTIONS.map((c, i) => ({
          slug: c.slug,
          title: c.title,
          description: c.description,
          rule: c.rule,
          art: c.art,
          banner: c.banner ?? null,
          sort: i,
        })),
    );
  }

  if (await isEmpty(posts)) {
    await insertEach(
      db,
      posts,
        POSTS.map((p) => ({
          slug: p.slug,
          title: p.title,
          excerpt: p.excerpt,
          category: p.category,
          body: p.body,
          author: p.author,
          tags: p.tags,
          minutes: p.minutes,
          cover: p.cover ?? null,
          art: p.art,
          publishedAt: p.date,
        })),
    );
  }

  if (await isEmpty(pages)) {
    await insertEach(
      db,
      pages,
      POLICIES.map((p) => ({ slug: p.slug, title: p.title, sub: p.sub, sections: p.sections })),
    );
  }
}
