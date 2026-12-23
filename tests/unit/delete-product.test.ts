import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { DB } from "@/db";
import { checkoutSessions, collections, orderItems, orders, products, stockMovements, stockReservations } from "@/db/schema";
import { seed } from "@/db/seed";
import { deleteUnsoldProduct } from "@/lib/admin/delete-product";
import { testDb } from "./helpers/db";

let db: DB;
let dispose: () => Promise<void>;

beforeEach(async () => {
  ({ db, dispose } = await testDb());
  await seed(db);
});
afterEach(() => dispose());

const exists = async (slug: string) => (await db.select().from(products).where(eq(products.slug, slug))).length === 1;
const hold = (expiresAt: Date) => db.insert(stockReservations).values({ cartToken: "cart", productSlug: "sora", quantity: 1, expiresAt });
const checkout = (values: Partial<typeof checkoutSessions.$inferInsert> = {}) =>
  db.insert(checkoutSessions).values({ id: "cs_1", items: [{ slug: "sora", qty: 1 }], totalCents: 100, ...values });

describe("deleting a product", () => {
  it("deletes an unsold one with its history and leaves the others", async () => {
    await db.insert(stockMovements).values({ productSlug: "sora", delta: 1, reason: "restock" });
    await db.insert(collections).values({ slug: "picks", title: { es: "a", en: "a" }, description: { es: "a", en: "a" }, rule: { type: "manual", slugs: ["sora", "kage"] }, art: { pattern: "waves", colors: ["#000000", "#000000", "#000000"] } });
    expect(await deleteUnsoldProduct(db, "sora")).toMatchObject({ ok: true });
    expect(await exists("sora")).toBe(false);
    expect(await exists("kage")).toBe(true);
    expect(await db.select().from(stockMovements).where(eq(stockMovements.productSlug, "sora"))).toHaveLength(0);
    const [picks] = await db.select().from(collections).where(eq(collections.slug, "picks"));
    expect(picks!.rule).toEqual({ type: "manual", slugs: ["kage"] });
  });

  it("keeps one that has an order", async () => {
    const [order] = await db.insert(orders).values({ status: "paid" }).returning();
    await db.insert(orderItems).values({ orderId: order!.id, productSlug: "sora", name: "Sora", quantity: 1, unitAmount: 100, total: 100 });
    expect(await deleteUnsoldProduct(db, "sora")).toEqual({ ok: false, reason: "ordered" });
    expect(await exists("sora")).toBe(true);
  });

  it("keeps one that is held in a checkout, until the hold expires", async () => {
    await hold(new Date(Date.now() + 60_000));
    expect(await deleteUnsoldProduct(db, "sora")).toEqual({ ok: false, reason: "paying" });
    await db.update(stockReservations).set({ expiresAt: new Date(Date.now() - 1000) });
    expect(await deleteUnsoldProduct(db, "sora")).toMatchObject({ ok: true });
  });

  it("keeps a made-to-order one while its checkout is open", async () => {
    await checkout();
    expect(await deleteUnsoldProduct(db, "sora")).toEqual({ ok: false, reason: "paying" });
    await db.update(checkoutSessions).set({ status: "expired" });
    expect(await deleteUnsoldProduct(db, "sora")).toMatchObject({ ok: true });
  });

  it("ignores a checkout left open long ago", async () => {
    await checkout({ createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) });
    expect(await deleteUnsoldProduct(db, "sora")).toMatchObject({ ok: true });
  });

  it("says when the product isn't there", async () => {
    expect(await deleteUnsoldProduct(db, "nope")).toEqual({ ok: false, reason: "missing" });
  });
});
