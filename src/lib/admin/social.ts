// The «Redes» calendar and its hand-over to Buffer (publications with an account
// of their own go out directly instead: direct.ts). The calendar lives in our
// database; Buffer only holds the next few publications of each network (its
// free plan has room for 10), and gets more as those go out.

import { and, asc, count, eq, gt, inArray, isNotNull, isNull, lt, lte, or, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { products, settings, socialAccounts, socialContent, socialPosts } from "@/db/schema";
import * as buffer from "./buffer";

export const BUFFER_SETTING = "buffer";
export const QUEUE_LIMIT = 10;
/** Buffer needs the time to be in the future when it gets the post. */
const MARGIN_MS = 2 * 60 * 1000;

export type BufferAccount = { keyEnc: string; organization: string; channels: buffer.Channel[] };
export type Buffer = { key: string; channels: buffer.Channel[] };
export type BufferClient = Pick<typeof buffer, "createPost" | "getPost" | "deletePost">;

export async function bufferAccount(db: DB): Promise<BufferAccount | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, BUFFER_SETTING));
  return (row?.value as BufferAccount | undefined) ?? null;
}

/** Hands planned publications to Buffer, soonest first, while each network's queue has room. */
export async function sendPlanned(db: DB, account: Buffer, site: string, client: BufferClient = buffer, now = new Date()) {
  let sent = 0;
  let failed = 0;
  for (const channel of account.channels) {
    const [used] = await db
      .select({ n: count() })
      .from(socialPosts)
      .where(and(isNull(socialPosts.accountId), eq(socialPosts.network, channel.service), inArray(socialPosts.status, ["queued", "sending"])));
    let room = QUEUE_LIMIT - (used?.n ?? 0);
    if (room <= 0) continue;
    const due = await db
      .select({ post: socialPosts, content: socialContent })
      .from(socialPosts)
      .innerJoin(socialContent, eq(socialContent.id, socialPosts.contentId))
      .where(and(isNull(socialPosts.accountId), eq(socialPosts.network, channel.service), eq(socialPosts.status, "planned"), gt(socialPosts.scheduledAt, new Date(now.getTime() + MARGIN_MS))))
      .orderBy(asc(socialPosts.scheduledAt))
      .limit(room);
    for (const { post, content } of due) {
      if (room <= 0) break;
      // Claimed first, so the daily job and a click can't both send it.
      const [claimed] = await db
        .update(socialPosts)
        .set({ status: "sending", updatedAt: new Date() })
        .where(and(eq(socialPosts.id, post.id), eq(socialPosts.status, "planned")))
        .returning({ id: socialPosts.id });
      if (!claimed) continue;
      try {
        const bufferPostId = await client.createPost(account.key, {
          channelId: channel.id,
          network: channel.service,
          kind: content.kind,
          text: post.text,
          dueAt: post.scheduledAt,
          media: content.media.map((url) => new URL(url, site).toString()),
          coverMs: content.coverMs,
        });
        await db.update(socialPosts).set({ status: "queued", bufferPostId, error: null, updatedAt: new Date() }).where(eq(socialPosts.id, post.id));
        room--;
        sent++;
      } catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        // Without a refusal we don't know whether Buffer got it: never resend by itself.
        const unsure = !(e instanceof buffer.BufferError && e.refused);
        await db
          .update(socialPosts)
          .set({ status: "failed", error: unsure ? `${message} Mira en Buffer si llegó antes de reintentar.` : message, updatedAt: new Date() })
          .where(eq(socialPosts.id, post.id));
        failed++;
        // What refused one would likely refuse the rest: they stay planned until it's sorted out.
        break;
      }
    }
  }
  return { sent, failed };
}

/** Asks Buffer what became of the publications whose time has passed. */
export async function checkSent(db: DB, account: Buffer, client: BufferClient = buffer, now = new Date()) {
  const waiting = await db
    .select()
    .from(socialPosts)
    .where(and(eq(socialPosts.status, "queued"), isNotNull(socialPosts.bufferPostId), lt(socialPosts.scheduledAt, now)))
    .limit(40);
  for (const post of waiting) {
    try {
      const found = await client.getPost(account.key, post.bufferPostId!);
      if (found.status === "sent") await db.update(socialPosts).set({ status: "published", updatedAt: new Date() }).where(eq(socialPosts.id, post.id));
      else if (found.status === "error")
        await db
          .update(socialPosts)
          .set({ status: "failed", error: found.error?.message ?? "La red no lo ha aceptado.", updatedAt: new Date() })
          .where(eq(socialPosts.id, post.id));
    } catch (e) {
      console.error("buffer status", post.id, e);
    }
  }
  // A send that was cut off halfway.
  await db
    .update(socialPosts)
    .set({ status: "failed", error: "El envío se cortó. Mira en Buffer si llegó antes de reintentar." })
    .where(and(isNull(socialPosts.accountId), eq(socialPosts.status, "sending"), lte(socialPosts.updatedAt, new Date(now.getTime() - 10 * 60 * 1000))));
}

/** Takes one publication out of Buffer, if it's there. Throws if Buffer won't. */
export async function withdraw(post: { bufferPostId: string | null; status: string }, account: Buffer | null, client: BufferClient = buffer) {
  if (post.status !== "queued" || !post.bufferPostId) return;
  if (!account) throw new buffer.BufferError("Está en Buffer y la cuenta no está conectada: bórralo en Buffer o vuelve a conectarla.", true);
  await client.deletePost(account.key, post.bufferPostId);
}

/**
 * Leaves Buffer: what's still to come goes to the accounts connected here, network
 * by network. What Buffer won't let go of stays with it, so nothing goes out twice.
 */
export async function moveFromBuffer(db: DB, account: Buffer, client: BufferClient = buffer, now = new Date()) {
  const own = await db.select().from(socialAccounts).where(and(isNotNull(socialAccounts.tokensEnc), isNull(socialAccounts.error)));
  const result = { moved: 0, left: [] as string[] };
  const coming = await db
    .select()
    .from(socialPosts)
    // Those about to go out are left alone: Buffer may already be on them.
    .where(and(isNull(socialPosts.accountId), inArray(socialPosts.status, ["planned", "queued"]), gt(socialPosts.scheduledAt, new Date(now.getTime() + 5 * 60 * 1000))))
    .orderBy(asc(socialPosts.scheduledAt));
  // The planned ones first: they'd fill the room the others leave in Buffer.
  for (const status of ["planned", "queued"]) {
    for (const post of coming.filter((p) => p.status === status)) {
      const accounts = own.filter((a) => a.network === post.network);
      if (accounts.length !== 1) {
        result.left.push(`${post.id}: ${accounts.length ? "hay varias cuentas" : "no hay cuenta"} de ${post.network}`);
        continue;
      }
      try {
        await withdraw(post, account, client);
      } catch (e) {
        result.left.push(`${post.id}: ${e instanceof Error ? e.message : e}`);
        continue;
      }
      await db
        .update(socialPosts)
        .set({ status: "planned", accountId: accounts[0]!.id, bufferPostId: null, error: null, updatedAt: new Date() })
        .where(and(eq(socialPosts.id, post.id), eq(socialPosts.status, post.status)));
      result.moved++;
    }
  }
  return result;
}

/** Everything kept for a deleted watch: queued publications are cancelled too. */
export async function removeProductSocial(db: DB, slug: string, account: Buffer | null, client: BufferClient = buffer) {
  // A piece showing other watches too passes to the next one instead.
  for (const c of await db.select().from(socialContent).where(withWatch(slug))) {
    const left = [c.productSlug, ...(c.otherSlugs ?? [])].filter((s) => s !== slug);
    if (left.length) await db.update(socialContent).set({ productSlug: left[0]!, otherSlugs: left.slice(1) }).where(eq(socialContent.id, c.id));
  }
  const content = await db.select().from(socialContent).where(eq(socialContent.productSlug, slug));
  if (!content.length) return [];
  const ids = content.map((c) => c.id);
  const posts = await db.select().from(socialPosts).where(inArray(socialPosts.contentId, ids));
  for (const post of posts) await withdraw(post, account, client).catch((e) => console.error("buffer cancel", post.id, e));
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
