import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { adminUsers, auditLog, orders, products, stockMovements } from "@/db/schema";
import { seed } from "@/db/seed";
import { STORE } from "@/lib/store";
import { testDb } from "./helpers/db";
import { paidSession, stripeReturning } from "./helpers/stripe";

// Refunds from the order page (Pedidos → an order → Reembolso): the amount goes to
// Stripe, the order keeps count, and the charge.refunded event Stripe sends
// back afterwards doesn't count it a second time.

let db: DB;
let dispose: () => Promise<void>;
let admin: typeof adminUsers.$inferSelect;
const create = vi.fn();
vi.mock("@/db", () => ({ getDb: async () => db }));
vi.mock("@/lib/catalog-server", () => ({ getStoreSettings: async () => STORE }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => ({ refunds: { create } }) }));
vi.mock("@/lib/admin/dal", async (original) => ({ ...(await original<object>()), requirePermission: async () => admin }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
const { refund } = await import("@/app/admin/(panel)/orders/actions");
const { recordCheckout, recordChargeRefunded } = await import("@/lib/orders");

let orderId: number;
const form = (fields: Record<string, string>) => {
  const f = new FormData();
  f.set("id", String(orderId));
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
};
const order = async () => (await db.select().from(orders).where(eq(orders.id, orderId)))[0]!;
const stock = async () => (await db.select().from(products).where(eq(products.slug, "sora")))[0]!.stock;

beforeEach(async () => {
  ({ db, dispose } = await testDb());
  await seed(db);
  await db.update(products).set({ stock: 2 }).where(eq(products.slug, "sora"));
  [admin] = (await db.insert(adminUsers).values({ email: "owner@example.com", name: "Owner", role: "owner", passwordHash: "x", notify: [] }).returning()) as [typeof admin];
  orderId = (await recordCheckout(stripeReturning(paidSession()), "cs_test_order"))!.id;
  create.mockReset().mockResolvedValue({ id: "re_1" });
});
afterEach(() => dispose());

describe("refunds from the order page", () => {
  it("needs the confirmation box and an amount up to what's left", async () => {
    expect(await refund({}, form({ amount: "10" }))).toMatchObject({ error: expect.stringContaining("confirmar") });
    expect(await refund({}, form({ amount: "0", confirm: "on" }))).toMatchObject({ error: expect.any(String) });
    expect(await refund({}, form({ amount: "119,01", confirm: "on" }))).toMatchObject({ error: expect.any(String) });
    expect(create).not.toHaveBeenCalled();
  });

  it("refunds part, then the rest, and puts the pieces back if asked", async () => {
    expect(await refund({}, form({ amount: "40,50", confirm: "on" }))).toMatchObject({ ok: expect.any(String) });
    expect(create).toHaveBeenLastCalledWith(
      expect.objectContaining({ payment_intent: "pi_test", amount: 4050, reason: "requested_by_customer" }),
      { idempotencyKey: `refund-${orderId}-0-4050` },
    );
    expect(await order()).toMatchObject({ status: "paid", refunded: 4050 });
    expect(await stock()).toBe(1);

    // The rest: no amount, so Stripe refunds whatever is left on the payment.
    await refund({}, form({ amount: "78,50", confirm: "on", restock: "on" }));
    expect(create.mock.lastCall![0]).toMatchObject({ amount: undefined });
    expect(await order()).toMatchObject({ status: "refunded", refunded: 11900 });
    expect(await stock()).toBe(2);
    expect(await db.select().from(stockMovements).where(eq(stockMovements.reason, "cancel"))).toHaveLength(1);
    expect((await db.select().from(auditLog)).map((a) => a.action)).toEqual(["order.refund", "order.refund"]);
  });

  it("isn't counted again when Stripe's charge.refunded event comes back", async () => {
    await refund({}, form({ amount: "119", confirm: "on" }));
    await recordChargeRefunded({ payment_intent: "pi_test", amount_refunded: 11900, refunded: true } as Stripe.Charge);
    expect(await order()).toMatchObject({ status: "refunded", refunded: 11900 });
  });

  it("changes nothing when Stripe refuses the refund", async () => {
    create.mockRejectedValueOnce(new Error("Charge already refunded"));
    expect(await refund({}, form({ amount: "20", confirm: "on" }))).toMatchObject({ error: expect.stringContaining("Charge already refunded") });
    expect(await order()).toMatchObject({ status: "paid", refunded: 0 });
  });

  it("refunds in the currency the customer paid", async () => {
    // Paid 130.00 USD for the 119.00 € order (Adaptive Pricing).
    await db.update(orders).set({ presentmentCurrency: "usd", presentmentTotal: 13000 }).where(eq(orders.id, orderId));
    await refund({}, form({ amount: "59,50", confirm: "on" }));
    expect(create.mock.lastCall![0]).toMatchObject({ amount: 6500 });
    expect(await order()).toMatchObject({ refunded: 5950 });
  });
});
