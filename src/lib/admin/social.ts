// The «Redes» calendar and the pieces it publishes. Publishing itself is in direct.ts.

import { and, asc, eq, gt, inArray, lt, or, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { products, socialAccounts, socialContent, socialPosts } from "@/db/schema";

/** Everything kept for a deleted watch: its publications are cancelled too. */
export async function removeProductSocial(db: DB, slug: string) {
  // A piece showing other watches too passes to the next one instead.
  for (const c of await db.select().from(socialContent).where(withWatch(slug))) {
    const left = [c.productSlug, ...(c.otherSlugs ?? [])].filter((s) => s !== slug);
    if (left.length) await db.update(socialContent).set({ productSlug: left[0]!, otherSlugs: left.slice(1) }).where(eq(socialContent.id, c.id));
  }
  const content = await db.select().from(socialContent).where(eq(socialContent.productSlug, slug));
  if (!content.length) return [];
  const ids = content.map((c) => c.id);
  await db.delete(socialPosts).where(inArray(socialPosts.contentId, ids));
  await db.delete(socialContent).where(inArray(socialContent.id, ids));
  return content.flatMap((c) => [...c.media, ...(c.cover ? [c.cover] : [])]);
}

export type NewContent = Omit<typeof socialContent.$inferInsert, "id" | "productSlug" | "createdAt">;

/**
 * Saves a watch's newly made reels and carousel. Earlier ones that were never
 * scheduled are replaced; returns their files, which are no longer used.
 */
export async function replaceContent(db: DB, slug: string, items: NewContent[]) {
  const old = await db.select().from(socialContent).where(eq(socialContent.productSlug, slug));
  const used = old.length
    ? await db
        .select({ id: socialPosts.contentId })
        .from(socialPosts)
        .where(inArray(socialPosts.contentId, old.map((c) => c.id)))
    : [];
  const unused = old.filter((c) => !used.some((u) => u.id === c.id) && items.some((i) => i.title === c.title));
  if (unused.length) await db.delete(socialContent).where(inArray(socialContent.id, unused.map((c) => c.id)));
  for (const item of items) await db.insert(socialContent).values({ ...item, productSlug: slug });
  return unused.flatMap((c) => [...c.media, ...(c.cover ? [c.cover] : [])]);
}

/** A watch's content, newest first. */
export const productContent = (db: DB, slug: string) => db.select().from(socialContent).where(withWatch(slug)).orderBy(asc(socialContent.id));

const withWatch = (slug: string) =>
  or(eq(socialContent.productSlug, slug), sql`exists (select 1 from json_each(${socialContent.otherSlugs}) where value = ${slug})`)!;

/** Keeps the content with its watch when the watch's address changes. */
export async function renameProductSocial(db: DB, from: string, to: string) {
  for (const c of await db.select().from(socialContent).where(withWatch(from))) {
    const swap = (s: string) => (s === from ? to : s);
    await db
      .update(socialContent)
      .set({ productSlug: swap(c.productSlug), otherSlugs: c.otherSlugs?.map(swap) ?? null })
      .where(eq(socialContent.id, c.id));
  }
}

/** Every publication between two moments, with what it shows and its watch. */
export function postsBetween(db: DB, from: Date, to: Date) {
  return db
    .select({ post: socialPosts, content: socialContent, product: { name: products.name, status: products.status }, account: socialAccounts.name })
    .from(socialPosts)
    .innerJoin(socialContent, eq(socialContent.id, socialPosts.contentId))
    .leftJoin(products, eq(products.slug, socialContent.productSlug))
    .leftJoin(socialAccounts, eq(socialAccounts.id, socialPosts.accountId))
    .where(and(gt(socialPosts.scheduledAt, from), lt(socialPosts.scheduledAt, to)))
    .orderBy(asc(socialPosts.scheduledAt));
}
