import { and, eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { products, stockReservations } from "@/db/schema";
import { seed } from "@/db/seed";
import { testDb } from "./helpers/db";

// Checkout holds one-of-a-kind and limited pieces while the shopper pays
// (src/lib/stripe.ts → reserveCart). D1 has no transactions or row locks, so
// each hold is a single conditional insert; these tests make sure a piece can
// never be held twice, even when checkouts race.

let db: DB;
let dispose: () => Promise<void>;
vi.mock("@/db", () => ({ getDb: async () => db }));
const { reserveCart } = await import("@/lib/stripe");

const token = (name: string) => `cart-${name}-0123456789abcdef`;
const held = async (cart: string) =>
  db.select().from(stockReservations).where(and(eq(stockReservations.cartToken, token(cart)), eq(stockReservations.status, "held")));

beforeEach(async () => {
  ({ db, dispose } = await testDb());
  await seed(db);
  // One piece of Sora and of Kage; Satori stays made to order (no stock limit).
  await db.update(products).set({ stock: 1 }).where(eq(products.slug, "sora"));
  await db.update(products).set({ stock: 1 }).where(eq(products.slug, "kage"));
});
afterEach(() => dispose());

describe("stock holds", () => {
  it("holds the last piece for one cart and refuses it to another", async () => {
    const a = await reserveCart([{ slug: "sora", qty: 1 }], token("a"));
    expect(a.ok && a.reservationIds.length).toBe(1);
    expect(await reserveCart([{ slug: "sora", qty: 1 }], token("b"))).toEqual({ ok: false, unavailable: "sora" });
  });

  it("never holds more than there is, even when checkouts race", async () => {
    const results = await Promise.all(Array.from({ length: 10 }, (_, i) => reserveCart([{ slug: "sora", qty: 1 }], token(`race${i}`))));
    expect(results.filter((r) => r.ok)).toHaveLength(1);
    const live = await db.select().from(stockReservations).where(and(eq(stockReservations.productSlug, "sora"), eq(stockReservations.status, "held")));
    expect(live).toHaveLength(1);
  });

  it("lets a cart check out again without blocking itself", async () => {
    await reserveCart([{ slug: "sora", qty: 1 }], token("a"));
    const again = await reserveCart([{ slug: "sora", qty: 1 }], token("a"));
    expect(again.ok).toBe(true);
    expect(await held("a")).toHaveLength(1);
  });

  it("keeps a cart's earlier holds when a new attempt fails", async () => {
    await reserveCart([{ slug: "sora", qty: 1 }], token("a"));
    await reserveCart([{ slug: "kage", qty: 1 }], token("b"));
    expect(await reserveCart([{ slug: "sora", qty: 1 }, { slug: "kage", qty: 1 }], token("a"))).toEqual({ ok: false, unavailable: "kage" });
    const mine = await held("a");
    expect(mine.map((r) => r.productSlug)).toEqual(["sora"]);
  });

  it("frees pieces whose hold has expired", async () => {
    await reserveCart([{ slug: "sora", qty: 1 }], token("a"));
    await db.update(stockReservations).set({ expiresAt: new Date(Date.now() - 1000) });
    expect((await reserveCart([{ slug: "sora", qty: 1 }], token("b"))).ok).toBe(true);
  });

  it("doesn't hold made-to-order pieces, and refuses unknown or draft ones", async () => {
    const r = await reserveCart([{ slug: "satori", qty: 3 }], token("a"));
    expect(r.ok && r.reservationIds).toEqual([]);
    expect(await reserveCart([{ slug: "no-such-watch", qty: 1 }], token("a"))).toEqual({ ok: false, unavailable: "no-such-watch" });
    expect(await reserveCart([{ slug: "aozora", qty: 1 }], token("a"))).toEqual({ ok: false, unavailable: "aozora" });
  });
});
