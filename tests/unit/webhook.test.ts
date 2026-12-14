import { eq } from "drizzle-orm";
import Stripe from "stripe";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { checkoutSessions, commissions, orderEvents, orders, products, stockReservations, webhookEvents } from "@/db/schema";
import { seed } from "@/db/seed";
import { STORE } from "@/lib/store";
import { testDb } from "./helpers/db";
import { paidSession, stripeReturning } from "./helpers/stripe";

// Stripe's webhook (src/app/api/stripe/webhook/route.ts): signed requests only,
// each event handled once, failures saved and retried, and every event type the
// endpoint subscribes to, including when they arrive late or out of order.

const SECRET = "whsec_test_secret";
let db: DB;
let dispose: () => Promise<void>;
let stripe: Stripe;
vi.mock("@/db", () => ({ getDb: async () => db }));
vi.mock("@/lib/catalog-server", () => ({ getStoreSettings: async () => STORE }));
vi.mock("@/lib/stripe", () => ({ getStripe: () => stripe }));
const { POST } = await import("@/app/api/stripe/webhook/route");

const signer = new Stripe("sk_test_unused");

/** Points the Stripe client at these sessions, keeping the real signature checks. */
function useSessions(...sessions: Stripe.Checkout.Session[]) {
  stripe = Object.assign(stripeReturning(...sessions), { webhooks: signer.webhooks });
}

let n = 0;
async function send(type: string, object: object, id = `evt_${++n}`) {
  const payload = JSON.stringify({ id, object: "event", type, livemode: false, data: { object } });
  const signature = await signer.webhooks.generateTestHeaderStringAsync({ payload, secret: SECRET });
  const res = await POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": signature } }));
  return { status: res.status, body: await res.json(), id };
}

const charge = (amountRefunded: number, refunded: boolean) => ({ id: "ch_1", object: "charge", payment_intent: "pi_test", amount_refunded: amountRefunded, refunded });
const product = async (slug: string) => (await db.select().from(products).where(eq(products.slug, slug)))[0]!;
const allOrders = () => db.select().from(orders);

beforeEach(async () => {
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  ({ db, dispose } = await testDb());
  await seed(db);
  await db.update(products).set({ stock: 2 }).where(eq(products.slug, "sora"));
  await db.insert(checkoutSessions).values({ id: "cs_test_order", cartToken: "cart-a", items: [{ slug: "sora", qty: 1 }], totalCents: 11900 });
  await db.insert(stockReservations).values({ cartToken: "cart-a", checkoutSessionId: "cs_test_order", productSlug: "sora", quantity: 1, expiresAt: new Date(Date.now() + 60_000) });
  useSessions(paidSession());
});
afterEach(() => dispose());

describe("Stripe webhook", () => {
  it("refuses requests without a valid signature", async () => {
    const payload = JSON.stringify({ id: "evt_forged", object: "event", type: "checkout.session.completed", data: { object: { id: "cs_test_order" } } });
    const unsigned = await POST(new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload }));
    expect(unsigned.status).toBe(400);
    const forged = await POST(
      new Request("http://localhost/api/stripe/webhook", { method: "POST", body: payload, headers: { "stripe-signature": `t=${Math.floor(Date.now() / 1000)},v1=deadbeef` } }),
    );
    expect(forged.status).toBe(400);
    expect(await db.select().from(webhookEvents)).toHaveLength(0);
    expect(await allOrders()).toHaveLength(0);
  });

  it("turns a completed checkout into an order, once, however often Stripe sends it", async () => {
    const first = await send("checkout.session.completed", { id: "cs_test_order" });
    expect(first).toMatchObject({ status: 200, body: { received: true } });
    const again = await send("checkout.session.completed", { id: "cs_test_order" }, first.id);
    expect(again.body).toMatchObject({ duplicate: true });

    expect(await allOrders()).toMatchObject([{ status: "paid", total: 11900, paymentIntentId: "pi_test" }]);
    expect((await product("sora")).stock).toBe(1);
    expect((await db.select().from(webhookEvents))[0]).toMatchObject({ id: first.id, type: "checkout.session.completed", error: null });
    expect((await db.select().from(webhookEvents))[0]!.processedAt).toBeInstanceOf(Date);
  });

  it("saves a failure for Stripe to retry, and handles the retry", async () => {
    useSessions(); // Stripe can't find the session: the handler throws.
    const failed = await send("checkout.session.completed", { id: "cs_test_order" });
    expect(failed.status).toBe(500);
    expect((await db.select().from(webhookEvents))[0]).toMatchObject({ processedAt: null, error: expect.stringContaining("No such checkout session") });
    expect(await allOrders()).toHaveLength(0);

    useSessions(paidSession());
    const retried = await send("checkout.session.completed", { id: "cs_test_order" }, failed.id);
    expect(retried.status).toBe(200);
    expect(await allOrders()).toHaveLength(1);
    expect((await db.select().from(webhookEvents))[0]).toMatchObject({ error: null });
  });

  it("frees the held pieces when a checkout expires unpaid", async () => {
    await send("checkout.session.expired", { id: "cs_test_order", object: "checkout.session", customer_details: { email: "ana@example.com" } });
    expect((await db.select().from(stockReservations))[0]!.status).toBe("released");
    expect((await db.select().from(checkoutSessions))[0]).toMatchObject({ status: "expired", email: "ana@example.com" });
    expect(await allOrders()).toHaveLength(0);
  });

  it("ignores an expiry that arrives after the checkout was paid", async () => {
    await send("checkout.session.completed", { id: "cs_test_order" });
    await send("checkout.session.expired", { id: "cs_test_order", object: "checkout.session", customer_details: null });
    expect((await db.select().from(stockReservations))[0]!.status).toBe("converted");
    expect((await db.select().from(checkoutSessions))[0]!.status).toBe("complete");
    expect(await allOrders()).toMatchObject([{ status: "paid" }]);
  });

  it("records a delayed payment (a bank debit) when it succeeds", async () => {
    useSessions(paidSession({ payment_status: "unpaid" }));
    await send("checkout.session.completed", { id: "cs_test_order" });
    expect(await allOrders()).toMatchObject([{ status: "awaiting_payment", paidAt: null }]);

    useSessions(paidSession());
    await send("checkout.session.async_payment_succeeded", { id: "cs_test_order" });
    expect(await allOrders()).toMatchObject([{ status: "paid" }]);
    expect((await db.select().from(orderEvents)).map((e) => e.type)).toEqual(["created", "paid"]);
  });

  it("puts the pieces back when a delayed payment fails", async () => {
    useSessions(paidSession({ payment_status: "unpaid" }));
    await send("checkout.session.completed", { id: "cs_test_order" });
    expect((await product("sora")).stock).toBe(1);

    await send("checkout.session.async_payment_failed", { id: "cs_test_order" });
    expect(await allOrders()).toMatchObject([{ status: "payment_failed" }]);
    expect((await product("sora")).stock).toBe(2);

    // A second failure event changes nothing.
    await send("checkout.session.async_payment_failed", { id: "cs_test_order" });
    expect((await product("sora")).stock).toBe(2);
  });

  it("keeps refunds made in Stripe's Dashboard in step with the order", async () => {
    await send("checkout.session.completed", { id: "cs_test_order" });
    await send("charge.refunded", charge(4000, false));
    expect(await allOrders()).toMatchObject([{ status: "paid", refunded: 4000 }]);
    await send("charge.refunded", charge(11900, true));
    expect(await allOrders()).toMatchObject([{ status: "refunded", refunded: 11900 }]);
    expect((await db.select().from(orderEvents)).filter((e) => e.type === "refund")).toHaveLength(2);
  });

  it("ignores refunds of payments that aren't orders", async () => {
    const res = await send("charge.refunded", { ...charge(500, false), payment_intent: "pi_elsewhere" });
    expect(res.status).toBe(200);
    expect(await allOrders()).toHaveLength(0);
  });

  it("sends bespoke payments to the commission, not to the shop's orders", async () => {
    const [c] = await db
      .insert(commissions)
      .values({ tokenHash: "hash", name: "Leo", email: "leo@example.com", brief: "Un dragón", quote: { priceCents: 40000, depositPercent: 30, buildDays: 20, sentAt: "2026-12-01" } })
      .returning();
    useSessions(paidSession({ id: "cs_test_deposit", amount_total: 12000, metadata: { commission_id: String(c!.id), kind: "deposit" } }));
    await send("checkout.session.completed", { id: "cs_test_deposit", metadata: { commission_id: String(c!.id) } });

    expect(await allOrders()).toMatchObject([{ kind: "commission", commissionId: c!.id, total: 12000 }]);
    expect((await product("sora")).stock).toBe(2);
  });
});
