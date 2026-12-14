import { eq } from "drizzle-orm";
import type Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { checkoutSessions, orderEvents, orderItems, orders, products, stockMovements, stockReservations } from "@/db/schema";
import { seed } from "@/db/seed";
import { STORE } from "@/lib/store";
import { testDb } from "./helpers/db";

// Paid checkouts become orders through Stripe's webhook (src/lib/orders.ts →
// recordCheckout). Stripe can send an event twice, late, or two events for the
// same payment at once; D1 has no transactions, so the order is written in two
// atomic batches. These tests pin down that the result is always one order with
// the right stock and edition numbers.

let db: DB;
let dispose: () => Promise<void>;
vi.mock("@/db", () => ({ getDb: async () => db }));
vi.mock("@/lib/catalog-server", () => ({ getStoreSettings: async () => STORE }));
const { recordCheckout } = await import("@/lib/orders");

function session(overrides: Partial<Stripe.Checkout.Session> = {}, slug = "sora", quantity = 1) {
  return {
    id: "cs_test_order",
    object: "checkout.session",
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    livemode: false,
    locale: "es",
    currency: "eur",
    amount_subtotal: 11900 * quantity,
    amount_total: 11900 * quantity,
    total_details: { amount_tax: 2065 * quantity, amount_shipping: 0, amount_discount: 0 },
    customer_details: { email: "ana@example.com", name: "Ana", phone: null, address: { country: "ES" } },
    collected_information: { shipping_details: { name: "Ana", address: { line1: "Calle 1", city: "Madrid", postal_code: "28001", country: "ES" } } },
    line_items: {
      data: [{ quantity, description: "Reloj", amount_total: 11900 * quantity, amount_tax: 2065 * quantity, price: { unit_amount: 11900, product: { id: "prod_1", metadata: { slug } } } }],
    },
    payment_intent: { id: "pi_test", latest_charge: { balance_transaction: { fee: 300 } } },
    discounts: [],
    custom_fields: [],
    metadata: {},
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
}

const stripeReturning = (s: Stripe.Checkout.Session) => ({ checkout: { sessions: { retrieve: async () => s } } }) as unknown as Stripe;
const product = async (slug: string) => (await db.select().from(products).where(eq(products.slug, slug)))[0]!;

beforeEach(async () => {
  ({ db, dispose } = await testDb());
  await seed(db);
  await db.update(products).set({ stock: 2 }).where(eq(products.slug, "sora"));
  // The checkout that led here: its record and its stock hold.
  await db.insert(checkoutSessions).values({ id: "cs_test_order", cartToken: "cart-a", items: [{ slug: "sora", qty: 1 }], totalCents: 11900 });
  await db.insert(stockReservations).values({ cartToken: "cart-a", checkoutSessionId: "cs_test_order", productSlug: "sora", quantity: 1, expiresAt: new Date(Date.now() + 60_000) });
});
afterEach(() => dispose());

describe("recording a paid checkout", () => {
  it("creates the order, its items and its history, and takes the stock", async () => {
    const order = await recordCheckout(stripeReturning(session()), "cs_test_order");
    expect(order).toMatchObject({ status: "paid", total: 11900, tax: 2065, email: "ana@example.com", fee: 300 });
    expect(order!.dueAt).toBeInstanceOf(Date);

    expect(await db.select().from(orderItems)).toMatchObject([{ orderId: order!.id, productSlug: "sora", quantity: 1, unitAmount: 11900 }]);
    expect((await product("sora")).stock).toBe(1);
    expect(await db.select().from(stockMovements)).toMatchObject([{ productSlug: "sora", delta: -1, reason: "sale" }]);
    expect((await db.select().from(stockReservations))[0]!.status).toBe("converted");
    expect((await db.select().from(checkoutSessions))[0]).toMatchObject({ status: "complete", email: "ana@example.com" });
    expect(await db.select().from(orderEvents)).toMatchObject([{ orderId: order!.id, type: "paid" }]);
  });

  it("makes one order when the same event arrives twice", async () => {
    const stripe = stripeReturning(session());
    await recordCheckout(stripe, "cs_test_order");
    await recordCheckout(stripe, "cs_test_order");
    expect(await db.select().from(orders)).toHaveLength(1);
    expect((await product("sora")).stock).toBe(1);
  });

  it("makes one order when two events for the same payment arrive together", async () => {
    const stripe = stripeReturning(session());
    await Promise.all([recordCheckout(stripe, "cs_test_order"), recordCheckout(stripe, "cs_test_order"), recordCheckout(stripe, "cs_test_order")]);
    expect(await db.select().from(orders)).toHaveLength(1);
    expect(await db.select().from(orderItems)).toHaveLength(1);
    expect((await product("sora")).stock).toBe(1);
  });

  it("numbers limited editions in order", async () => {
    await db.update(products).set({ edition: 10, editionsSold: 3, stock: 7 }).where(eq(products.slug, "sora"));
    await recordCheckout(stripeReturning(session({}, "sora", 2)), "cs_test_order");
    expect((await db.select().from(orderItems))[0]!.editionNumbers).toEqual([4, 5]);
    expect(await product("sora")).toMatchObject({ editionsSold: 5, stock: 5 });
  });

  it("leaves made-to-order pieces without stock, and flags pieces sold beyond the stock", async () => {
    await recordCheckout(stripeReturning(session({}, "satori")), "cs_test_order");
    expect((await product("satori")).stock).toBeNull();
    expect(await db.select().from(stockMovements)).toHaveLength(0);

    await db.update(products).set({ stock: 0 }).where(eq(products.slug, "kage"));
    const order = await recordCheckout(stripeReturning(session({ id: "cs_test_oversold" }, "kage")), "cs_test_oversold");
    expect((await product("kage")).stock).toBe(-1);
    expect((await db.select().from(orders).where(eq(orders.id, order!.id)))[0]!.oversold).toBe(true);
  });

  it("moves a pending payment to paid when the money arrives", async () => {
    const pending = await recordCheckout(stripeReturning(session({ payment_status: "unpaid" })), "cs_test_order");
    expect(pending).toMatchObject({ status: "awaiting_payment", paidAt: null });
    const paid = await recordCheckout(stripeReturning(session()), "cs_test_order");
    expect(paid).toMatchObject({ id: pending!.id, status: "paid" });
    expect((await db.select().from(orderEvents)).map((e) => e.type)).toEqual(["created", "paid"]);
    // A late "completed" event can't undo it.
    expect(await recordCheckout(stripeReturning(session({ payment_status: "unpaid" })), "cs_test_order")).toMatchObject({ status: "paid" });
  });
});
