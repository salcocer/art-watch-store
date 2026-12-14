import "server-only";
import { and, asc, desc, eq, lte } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import type { Post } from "@/content/blog";
import type { Policy } from "@/content/policies";
import { getDb } from "@/db";
import { pages, posts, translations } from "@/db/schema";
import type { Art } from "./catalog";

// Blog posts, policy pages and interface-text overrides, edited in Admin →
// Contenido and cached until the next save there.

export const CONTENT_TAG = "content";

// In development the cache is kept on disk across restarts: a key per server start
// keeps it from hiding content added by a migration or the seed (as in catalog-server.ts).
const DEV_RUN = process.env.NODE_ENV === "development" ? `-${Date.now()}` : "";

const loadPosts = unstable_cache(
  async (today: string): Promise<Post[]> => {
    const db = await getDb();
    const rows = await db
      .select()
      .from(posts)
      .where(and(eq(posts.status, "published"), lte(posts.publishedAt, today)))
      .orderBy(desc(posts.publishedAt));
    return rows.map((p) => ({
      slug: p.slug,
      title: p.title,
      excerpt: p.excerpt,
      category: p.category,
      date: p.publishedAt,
      minutes: p.minutes,
      author: p.author,
      tags: p.tags,
      body: p.body,
      cover: p.cover ?? undefined,
      art: p.art as Art,
    }));
  },
  ["posts-v1" + DEV_RUN],
  { tags: [CONTENT_TAG] },
);

/** Published posts, newest first. Posts dated in the future appear on their date. */
export async function getPosts() {
  return loadPosts(new Date().toISOString().slice(0, 10));
}

export async function findPost(slug: string) {
  return (await getPosts()).find((p) => p.slug === slug);
}

const loadPolicies = unstable_cache(
  async (): Promise<Policy[]> => {
    const db = await getDb();
    const rows = await db.select().from(pages).orderBy(asc(pages.slug));
    return rows.map((p) => ({ slug: p.slug, title: p.title, sub: p.sub, sections: p.sections }));
  },
  ["policies-v1" + DEV_RUN],
  { tags: [CONTENT_TAG] },
);

export async function getPolicies() {
  return loadPolicies();
}

export async function findPolicy(slug: string) {
  return (await loadPolicies()).find((p) => p.slug === slug);
}

const loadOverrides = unstable_cache(
  async (): Promise<Record<string, Record<string, string>>> => {
    const db = await getDb();
    const rows = await db.select().from(translations);
    const out: Record<string, Record<string, string>> = {};
    for (const r of rows) (out[r.locale] ??= {})[r.key] = r.value;
    return out;
  },
  ["translations-v1" + DEV_RUN],
  { tags: [CONTENT_TAG] },
);

/** Interface-text overrides for a language, keyed by dotted path ("ui.cart.title"). */
export async function getOverrides(locale: string) {
  return (await loadOverrides())[locale] ?? {};
}
