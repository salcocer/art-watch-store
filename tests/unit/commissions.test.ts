import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { commissions, orderEvents, orderItems, orders } from "@/db/schema";
import { eur } from "@/lib/admin/format";
import { STORE } from "@/lib/store";
import { testDb } from "./helpers/db";
import { paidSession, stripeReturning } from "./helpers/stripe";

// Bespoke commissions are paid in two Checkouts (src/lib/commissions.ts →
// recordCommissionPayment): the deposit opens an order on the production board,
// the balance completes it and brings the shipping address. Stripe can send
// either event twice or at the same time.

let db: DB;
let dispose: () => Promise<void>;
vi.mock("@/db", () => ({ getDb: async () => db }));
vi.mock("@/lib/catalog-server", () => ({ getStoreSettings: async () => STORE }));
const { recordCommissionPayment } = await import("@/lib/commissions");

let id: number;
const quote = { priceCents: 40000, depositPercent: 30, buildDays: 20, sentAt: "2026-12-01" };

function payment(kind: "deposit" | "balance", amount: number, overrides = {}) {
  return paidSession({
    id: `cs_test_${kind}`,
    amount_total: amount,
    total_details: { amount_tax: Math.round(amount * 0.1736), amount_shipping: 0, amount_discount: 0 },
    payment_intent: `pi_${kind}`,
    customer_details: { email: "leo@example.com", name: "Leo", phone: "+34600000000", address: { country: "ES" } },
    collected_information: kind === "balance" ? { shipping_details: { name: "Leo", address: { line1: "Calle 2", city: "Sevilla", postal_code: "41001", country: "ES" } } } : null,
    metadata: { commission_id: String(id), kind },
    ...overrides,
  } as never);
}

const pay = (session: ReturnType<typeof payment>) => recordCommissionPayment(stripeReturning(session), session.id);
const commission = async () => (await db.select().from(commissions).where(eq(commissions.id, id)))[0]!;

beforeEach(async () => {
  ({ db, dispose } = await testDb());
  const [c] = await db.insert(commissions).values({ tokenHash: "hash", name: "Leo", email: "leo@example.com", brief: "Un dragón en la esfera", status: "quoted", quote }).returning();
  id = c!.id;
});
afterEach(() => dispose());

describe("commission payments", () => {
  it("opens an order on the production board when the deposit is paid", async () => {
    await pay(payment("deposit", 12000));
    const [order] = await db.select().from(orders);
    expect(order).toMatchObject({ kind: "commission", commissionId: id, status: "paid", total: 12000, paymentIntentId: "pi_deposit", productionStage: STORE.stages[1] });
    expect(order!.dueAt).toBeInstanceOf(Date);
    expect(await db.select().from(orderItems)).toMatchObject([{ orderId: order!.id, quantity: 1, unitAmount: 40000 }]);
    expect(await commission()).toMatchObject({ status: "deposit_paid", depositCents: 12000, orderId: order!.id });
  });

  it("makes one order when the deposit event arrives twice, or twice at once", async () => {
    await Promise.all([pay(payment("deposit", 12000)), pay(payment("deposit", 12000))]);
    await pay(payment("deposit", 12000));
    expect(await db.select().from(orders)).toHaveLength(1);
    expect(await db.select().from(orderItems)).toHaveLength(1);
  });

  it("records nothing while a delayed payment is still pending", async () => {
    await pay(payment("deposit", 12000, { payment_status: "unpaid" }));
    expect(await db.select().from(orders)).toHaveLength(0);
    expect((await commission()).status).toBe("quoted");
  });

  it("adds the final payment and the shipping address to the order", async () => {
    await pay(payment("deposit", 12000));
    await pay(payment("balance", 28000));
    const [order] = await db.select().from(orders);
    expect(order).toMatchObject({ total: 40000, subtotal: 40000, country: "ES", phone: "+34600000000" });
    expect(order!.shippingAddress).toMatchObject({ name: "Leo", city: "Sevilla" });
    expect(await commission()).toMatchObject({ status: "balance_paid" });
    expect((await db.select().from(orderEvents)).map((e) => e.message)).toEqual([`Señal pagada: ${eur(12000)}`, `Pago final: ${eur(28000)}`]);
  });

  it("counts the final payment once when its event arrives twice, or twice at once", async () => {
    await pay(payment("deposit", 12000));
    await Promise.all([pay(payment("balance", 28000)), pay(payment("balance", 28000))]);
    await pay(payment("balance", 28000));
    expect((await db.select().from(orders))[0]!.total).toBe(40000);
    expect(await db.select().from(orderEvents)).toHaveLength(2);
  });

  it("ignores a final payment before the deposit", async () => {
    await pay(payment("balance", 28000));
    expect(await db.select().from(orders)).toHaveLength(0);
    expect((await commission()).balancePaidAt).toBeNull();
  });
});
