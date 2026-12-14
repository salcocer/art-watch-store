import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { rateLimits } from "@/db/schema";
import { testDb } from "./helpers/db";

let db: DB;
let dispose: () => Promise<void>;
vi.mock("@/db", () => ({ getDb: async () => db }));
const { rateLimited } = await import("@/lib/rate-limit");

// As on Cloudflare: cf-connecting-ip is the real address; x-forwarded-for is whatever the visitor sent.
const from = (address: string, spoofed = "10.0.0.1") =>
  new Request("http://shop.test/api/newsletter", { method: "POST", headers: { "cf-connecting-ip": address, "x-forwarded-for": `${spoofed}, ${address}` } });

describe("rate limits", () => {
  beforeEach(async () => {
    ({ db, dispose } = await testDb());
  });
  afterEach(() => dispose());

  it("allows the limit, then refuses", async () => {
    const results = [];
    for (let i = 0; i < 11; i++) results.push(await rateLimited(from("203.0.113.1"), "newsletter"));
    expect(results.slice(0, 10)).toEqual(Array(10).fill(false));
    expect(results[10]).toBe(true);
  });

  it("counts each address and each endpoint separately", async () => {
    for (let i = 0; i < 5; i++) await rateLimited(from("203.0.113.2"), "contact");
    expect(await rateLimited(from("203.0.113.2"), "contact")).toBe(true);
    expect(await rateLimited(from("203.0.113.3"), "contact")).toBe(false);
    expect(await rateLimited(from("203.0.113.2"), "newsletter")).toBe(false);
  });

  it("starts counting again when the window has passed", async () => {
    for (let i = 0; i < 6; i++) await rateLimited(from("203.0.113.4"), "contact");
    expect(await rateLimited(from("203.0.113.4"), "contact")).toBe(true);
    await db.update(rateLimits).set({ windowStart: new Date(Date.now() - 61 * 60_000) });
    expect(await rateLimited(from("203.0.113.4"), "contact")).toBe(false);
  });

  it("can't be dodged by changing x-forwarded-for", async () => {
    for (let i = 0; i < 5; i++) await rateLimited(from("203.0.113.6", `10.0.0.${i}`), "contact");
    expect(await rateLimited(from("203.0.113.6", "10.9.9.9"), "contact")).toBe(true);
  });

  it("stores a hash, never the address", async () => {
    await rateLimited(from("203.0.113.5"), "contact");
    const rows = await db.select().from(rateLimits);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.key).toMatch(/^contact:[A-Za-z0-9_-]{22}$/);
    expect(rows[0]!.key).not.toContain("203.0.113.5");
  });
});
