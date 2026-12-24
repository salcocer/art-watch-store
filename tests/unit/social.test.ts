import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DB } from "@/db";
import { socialContent, socialPosts } from "@/db/schema";
import { productContent, removeProductSocial, renameProductSocial, replaceContent, type NewContent } from "@/lib/admin/social";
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
const later = (hours: number) => new Date(Date.now() + hours * 3600_000);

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
    expect(await removeProductSocial(db, "akane")).toEqual([]);
    expect((await productContent(db, "jardin"))[0]).toMatchObject({ productSlug: "jardin", otherSlugs: [] });
  });

  it("goes with its product, and so do its publications", async () => {
    await replaceContent(db, "kumo", [reel]);
    const [c] = await db.select().from(socialContent);
    await db.insert(socialPosts).values({ contentId: c!.id, network: "instagram", text: "", scheduledAt: later(1) });
    expect(await removeProductSocial(db, "kumo")).toContain("/files/social/a.mp4");
    expect(await db.select().from(socialPosts)).toHaveLength(0);
    expect(await db.select().from(socialContent)).toHaveLength(0);
  });
});
