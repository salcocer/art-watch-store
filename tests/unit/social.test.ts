import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { socialContent, socialPosts } from "@/db/schema";
import { BufferError, postInput } from "@/lib/admin/buffer";
import { checkSent, productContent, QUEUE_LIMIT, removeProductSocial, renameProductSocial, replaceContent, sendPlanned, type BufferClient, type NewContent } from "@/lib/admin/social";
import { fromSpainTime, spainTime } from "@/lib/social";
import { testDb } from "./helpers/db";

let db: DB;
let dispose: () => Promise<void>;

beforeEach(async () => {
  ({ db, dispose } = await testDb());
  // The migrations bring the shop's first week of publications.
  await db.delete(socialPosts);
  await db.delete(socialContent);
});
afterEach(() => dispose());

const captions = { instagram: "i", tiktok: "t", facebook: "f" };
const reel: NewContent = { kind: "reel", title: "Reel 1", media: ["/files/social/a.mp4"], cover: "/files/social/a.jpg", coverMs: 1000, captions };
const account = { key: "k", channels: [{ id: "c1", name: "nanudi", service: "instagram" as const }] };
const client = (over: Partial<BufferClient> = {}): BufferClient => ({
  createPost: vi.fn(async () => "buf"),
  getPost: vi.fn(async () => ({ status: "sent", error: null })),
  deletePost: vi.fn(async () => {}),
  ...over,
});
const later = (hours: number) => new Date(Date.now() + hours * 3600_000);

async function plan(n: number, at = (i: number) => later(i + 1)) {
  await replaceContent(db, "kumo", [reel]);
  const [c] = await db.select().from(socialContent);
  for (let i = 0; i < n; i++) await db.insert(socialPosts).values({ contentId: c!.id, network: "instagram", text: `${i}`, scheduledAt: at(i) });
  return c!;
}
const statuses = async () => (await db.select().from(socialPosts).orderBy(socialPosts.scheduledAt)).map((p) => p.status);

describe("Spain's time", () => {
  it.each([
    ["2026-01-15", "19:00", "2026-01-15T18:00:00.000Z"],
    ["2026-07-15", "19:00", "2026-07-15T17:00:00.000Z"],
    ["2027-03-28", "12:00", "2027-03-28T10:00:00.000Z"],
  ])("%s %s", (day, time, utc) => {
    expect(fromSpainTime(day, time)!.toISOString()).toBe(utc);
    expect(spainTime(new Date(utc))).toEqual({ day, time });
  });
  it("rejects what isn't a date", () => expect(fromSpainTime("mañana", "19:00")).toBeNull());
});

describe("sending to Buffer", () => {
  it("fills the queue up to its limit, soonest first, and no further", async () => {
    await plan(QUEUE_LIMIT + 2);
    const buf = client();
    expect(await sendPlanned(db, account, "https://nanudi.es", buf)).toEqual({ sent: QUEUE_LIMIT, failed: 0 });
    expect((await statuses()).slice(-3)).toEqual(["queued", "planned", "planned"]);
    expect(buf.createPost).toHaveBeenCalledWith("k", expect.objectContaining({ text: "0", media: ["https://nanudi.es/files/social/a.mp4"] }));
    expect(await sendPlanned(db, account, "https://nanudi.es", buf)).toEqual({ sent: 0, failed: 0 });
  });

  it("leaves past times alone", async () => {
    await plan(1, () => later(-1));
    expect(await sendPlanned(db, account, "https://nanudi.es", client())).toEqual({ sent: 0, failed: 0 });
    expect(await statuses()).toEqual(["planned"]);
  });

  it("keeps the reason of a failure and doesn't send it again", async () => {
    await plan(1);
    const createPost = vi.fn(async () => {
      throw new BufferError("Vídeo demasiado corto", true);
    });
    await sendPlanned(db, account, "https://nanudi.es", client({ createPost }));
    await sendPlanned(db, account, "https://nanudi.es", client({ createPost }));
    expect(createPost).toHaveBeenCalledTimes(1);
    const [post] = await db.select().from(socialPosts);
    expect(post).toMatchObject({ status: "failed", error: "Vídeo demasiado corto" });
  });

  it("marks what Buffer says went out", async () => {
    await plan(1);
    await db.update(socialPosts).set({ status: "queued", bufferPostId: "buf", scheduledAt: later(-1) });
    await checkSent(db, account, client());
    expect(await statuses()).toEqual(["published"]);
  });

  it("asks for a reel on Instagram and a video post on TikTok", () => {
    const base = { channelId: "c", kind: "reel" as const, text: "x", dueAt: new Date("2027-01-01T18:00:00Z"), media: ["https://x/a.mp4"], coverMs: 1000 };
    expect(postInput({ ...base, network: "instagram" })).toMatchObject({
      mode: "customScheduled",
      dueAt: "2027-01-01T18:00:00.000Z",
      assets: [{ video: { url: "https://x/a.mp4", metadata: { thumbnailOffset: 1000 } } }],
      metadata: { instagram: { type: "reel", shouldShareToFeed: true } },
    });
    expect(postInput({ ...base, network: "tiktok" }).metadata).toEqual({ tiktok: { isAiGenerated: true } });
  });
});

describe("content kept with a product", () => {
  it("replaces what was never scheduled and keeps what was", async () => {
    await replaceContent(db, "kumo", [reel]);
    expect(await replaceContent(db, "kumo", [{ ...reel, media: ["/files/social/b.mp4"] }])).toContain("/files/social/a.mp4");
    expect(await db.select().from(socialContent)).toHaveLength(1);
    const [c] = await db.select().from(socialContent);
    await db.insert(socialPosts).values({ contentId: c!.id, network: "instagram", text: "", scheduledAt: later(1) });
    expect(await replaceContent(db, "kumo", [reel])).toEqual([]);
    expect(await db.select().from(socialContent)).toHaveLength(2);
  });

  it("shows a shared piece on each of its watches and keeps it while one is left", async () => {
    await db.insert(socialContent).values({ ...reel, productSlug: "akane", otherSlugs: ["hanazono"] });
    expect(await productContent(db, "hanazono")).toHaveLength(1);
    await renameProductSocial(db, "hanazono", "jardin");
    expect(await productContent(db, "jardin")).toHaveLength(1);
    expect(await removeProductSocial(db, "akane", account, client())).toEqual([]);
    expect((await productContent(db, "jardin"))[0]).toMatchObject({ productSlug: "jardin", otherSlugs: [] });
  });

  it("goes with its product, cancelling what was queued", async () => {
    await plan(2);
    await db.update(socialPosts).set({ status: "queued", bufferPostId: "buf" }).where(eq(socialPosts.text, "0"));
    const buf = client();
    expect(await removeProductSocial(db, "kumo", account, buf)).toContain("/files/social/a.mp4");
    expect(buf.deletePost).toHaveBeenCalledTimes(1);
    expect(await db.select().from(socialPosts)).toHaveLength(0);
    expect(await db.select().from(socialContent)).toHaveLength(0);
  });
});
