import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { analyticsDaily, settings } from "@/db/schema";
import { testDb } from "./helpers/db";

const sent: { to: string; subject: string; text: string }[] = [];
let accept = true;
vi.mock("@/lib/mail", () => ({ sendMail: async (m: (typeof sent)[number]) => (accept && sent.push(m), accept) }));
const { sendWeeklyReport } = await import("@/lib/admin/weekly-report");

let t: Awaited<ReturnType<typeof testDb>>;
beforeAll(async () => {
  t = await testDb();
  await t.db.insert(analyticsDaily).values([
    { day: "2026-12-27", metric: "visit", key: "instagram", count: 3 },
    { day: "2026-12-24", metric: "visit", key: "direct", count: 2 },
    { day: "2026-12-28", metric: "visit", key: "direct", count: 50 },
    { day: "2026-12-20", metric: "visit", key: "direct", count: 50 },
  ]);
  await t.db.insert(settings).values({ key: "weekly_report", value: { to: "ana@example.com" } });
});
afterAll(() => t.dispose());

describe("weekly visits email", () => {
  it("waits for Monday 07:00 UTC", async () => {
    expect(await sendWeeklyReport(t.db, new Date("2026-12-27T09:00:00Z"))).toBe(false);
    expect(await sendWeeklyReport(t.db, new Date("2026-12-28T06:55:00Z"))).toBe(false);
  });

  it("retries a failed send, then sends once with the week's numbers", async () => {
    accept = false;
    expect(await sendWeeklyReport(t.db, new Date("2026-12-28T07:00:00Z"))).toBe(false);
    accept = true;
    expect(await sendWeeklyReport(t.db, new Date("2026-12-28T07:05:00Z"))).toBe(true);
    expect(await sendWeeklyReport(t.db, new Date("2026-12-28T07:10:00Z"))).toBe(false);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ to: "ana@example.com", subject: "Nanudi: 5 visitas del 21/12 al 27/12" });
    expect(sent[0]!.text).toContain("instagram: 3");
  });

  it("sends a test right away, once", async () => {
    await t.db.update(settings).set({ value: { to: "ana@example.com", test: true } }).where(eq(settings.key, "weekly_report"));
    expect(await sendWeeklyReport(t.db, new Date("2026-12-29T12:00:00Z"))).toBe(true);
    expect(await sendWeeklyReport(t.db, new Date("2026-12-29T12:05:00Z"))).toBe(false);
  });
});
