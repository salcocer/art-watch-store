import "server-only";
import { and, eq, isNull, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { getDb } from "@/db";
import { runBatch } from "@/db/batch";
import { commissionMessages, commissions, orderEvents, orderItems, orders, type Quote } from "@/db/schema";
import { decrypt, encrypt, newToken, sha256 } from "./admin/crypto";
import { notify } from "./admin/notify";
import { addBusinessDays, eur, orderNumber } from "./admin/format";
import { getStoreSettings } from "./catalog-server";
import { sendMail } from "./mail";
import { SHIP_COUNTRIES } from "./shipping";
import { getStripe } from "./stripe";

// Bespoke commissions: request → quote → deposit → sketch approval → balance →
// shipping. The customer follows along on a private page (/bespoke/<token>);
// payment links there create a fresh Stripe Checkout each time they're clicked,
// so links in emails never expire.

type Commission = typeof commissions.$inferSelect;

const site = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
export const commissionUrl = (token: string, locale: string) => `${site()}${locale === "en" ? "/en" : ""}/bespoke/${token}`;

export async function findByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,80}$/.test(token)) return null;
  const db = await getDb();
  const [c] = await db.select().from(commissions).where(eq(commissions.tokenHash, sha256(token)));
  return c ?? null;
}

/** Saves a request from the bespoke form and tells the team. Returns the customer's private link. */
export async function createCommission(input: { name: string; email: string; phone?: string; baseModel?: string; brief: string; locale: string }) {
  const db = await getDb();
  const { token, hash } = newToken(24);
  const [c] = await db
    .insert(commissions)
    .values({ tokenHash: hash, tokenEnc: encrypt(token), name: input.name, email: input.email, phone: input.phone ?? null, baseModel: input.baseModel ?? null, brief: input.brief, locale: input.locale })
    .returning();
  await db.insert(commissionMessages).values({ commissionId: c!.id, from: "customer", body: input.brief });
  await notify("commission", `Nuevo encargo de ${input.name}`, input.brief.slice(0, 300), `/admin/commissions/${c!.id}`);
  const link = commissionUrl(token, input.locale);
  const es = input.locale !== "en";
  await sendMail({
    to: input.email,
    subject: es ? "Hemos recibido tu encargo · Nanudi" : "We've received your commission · Nanudi",
    text: es
      ? `Hola ${input.name},\n\nGracias por tu idea. Te enviaremos un presupuesto en uno o dos días. Puedes seguir tu encargo aquí:\n${link}\n\nNanudi`
      : `Hi ${input.name},\n\nThanks for your idea. We'll send you a quote within a day or two. You can follow your commission here:\n${link}\n\nNanudi`,
  }).catch((e) => console.error("commission email failed", e));
  return { commission: c!, link };
}

/** The customer's private link for a commission. */
export function linkFor(c: Commission) {
  return c.tokenEnc ? commissionUrl(decrypt(c.tokenEnc), c.locale) : null;
}

/** Emails the customer, in their language, with their private link. */
export async function emailCustomer(c: Commission, subject: { es: string; en: string }, body: { es: string; en: string }) {
  const es = c.locale !== "en";
  const link = linkFor(c);
  return sendMail({
    to: c.email,
    subject: `${es ? subject.es : subject.en} · Nanudi`,
    text: `${es ? `Hola ${c.name},` : `Hi ${c.name},`}\n\n${es ? body.es : body.en}${link ? `\n\n${link}` : ""}\n\nNanudi`,
  });
}

export const depositOf = (q: Quote) => Math.round((q.priceCents * q.depositPercent) / 100);

/** Creates a Stripe Checkout for the deposit or the balance and returns its URL. */
export async function startCommissionPayment(c: Commission, kind: "deposit" | "balance", returnUrl: string) {
  const stripe = getStripe();
  if (!stripe || !c.quote) return null;
  const deposit = c.depositCents ?? depositOf(c.quote);
  const amount = kind === "deposit" ? deposit : c.quote.priceCents - deposit;
  if (amount <= 0) return null;
  const es = c.locale !== "en";
  const store = await getStoreSettings();
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    ui_mode: "hosted_page",
    locale: es ? "es" : "en",
    customer_email: c.email,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: store.currency,
          unit_amount: amount,
          tax_behavior: "inclusive",
          product_data: {
            name: es ? `Encargo a medida #${c.id}: ${kind === "deposit" ? "señal" : "pago final"}` : `Bespoke commission #${c.id}: ${kind === "deposit" ? "deposit" : "final payment"}`,
            tax_code: "txcd_30060016",
          },
        },
      },
    ],
    automatic_tax: { enabled: true },
    metadata: { commission_id: String(c.id), kind },
    payment_intent_data: { description: `Nanudi bespoke #${c.id} (${kind})`, metadata: { commission_id: String(c.id), kind } },
    // The watch ships after the final payment, so that's when the address is collected.
    ...(kind === "balance" ? { shipping_address_collection: { allowed_countries: SHIP_COUNTRIES }, phone_number_collection: { enabled: true } } : {}),
    success_url: `${returnUrl}?paid=${kind}`,
    cancel_url: returnUrl,
  });
  return session.url;
}

/** Records a deposit or balance payment from the webhook. Safe to call twice. */
export async function recordCommissionPayment(stripe: Stripe, sessionId: string) {
  const session = await stripe.checkout.sessions.retrieve(sessionId);
  if (session.status !== "complete" || session.payment_status === "unpaid") return;
  const id = Number(session.metadata?.commission_id);
  const kind = session.metadata?.kind;
  const db = await getDb();
  const [c] = await db.select().from(commissions).where(eq(commissions.id, id));
  if (!c || !c.quote) return;
  const now = new Date();
  const store = await getStoreSettings();
  const pi = typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id;
  const amount = session.amount_total ?? 0;
  const tax = session.total_details?.amount_tax ?? 0;

  if (kind === "deposit" && !c.depositPaidAt) {
    // The deposit opens an order so the watch appears on the production board.
    const [order] = await db
      .insert(orders)
      .values({
        kind: "commission",
        commissionId: c.id,
        stripeSessionId: session.id,
        paymentIntentId: pi ?? null,
        livemode: session.livemode,
        status: "paid",
        productionStage: store.stages[1] ?? null,
        email: c.email,
        name: c.name,
        phone: c.phone,
        locale: c.locale,
        subtotal: amount,
        tax,
        total: amount,
        paidAt: now,
        dueAt: addBusinessDays(now, c.quote.buildDays),
        notes: c.brief.slice(0, 500),
      })
      .onConflictDoNothing()
      .returning();
    if (!order) return;
    await db.insert(orderItems).values({ orderId: order.id, name: `Encargo a medida #${c.id}`, quantity: 1, unitAmount: c.quote.priceCents, total: c.quote.priceCents });
    await db.insert(orderEvents).values({ orderId: order.id, type: "paid", message: `Señal pagada: ${eur(amount)}` });
    await db.update(commissions).set({ status: "deposit_paid", depositPaidAt: now, depositCents: amount, orderId: order.id, updatedAt: now }).where(eq(commissions.id, c.id));
    await notify("commission", `Señal pagada en el encargo #${c.id}`, `${c.name} · ${eur(amount)}. Toca preparar el boceto.`, `/admin/commissions/${c.id}`);
  }

  if (kind === "balance" && !c.balancePaidAt && c.orderId) {
    const [order] = await db.select().from(orders).where(eq(orders.id, c.orderId));
    if (!order) return;
    const shipping = session.collected_information?.shipping_details;
    // One batch (all or nothing), adding the payment only while the balance is
    // still unpaid: the same event arriving twice at once counts once.
    const [added] = await runBatch(db, [
      db
        .update(orders)
        .set({
          total: sql`${orders.total} + ${amount}`,
          subtotal: sql`${orders.subtotal} + ${amount}`,
          tax: sql`${orders.tax} + ${tax}`,
          shippingAddress: shipping ? { name: shipping.name, ...shipping.address } : order.shippingAddress,
          country: shipping?.address?.country ?? order.country,
          phone: session.customer_details?.phone ?? order.phone,
          updatedAt: now,
        })
        .where(and(eq(orders.id, order.id), sql`exists (select 1 from ${commissions} where ${commissions.id} = ${c.id} and ${commissions.balancePaidAt} is null)`))
        .returning({ id: orders.id }),
      db
        .update(commissions)
        .set({ status: "balance_paid", balancePaidAt: now, updatedAt: now })
        .where(and(eq(commissions.id, c.id), isNull(commissions.balancePaidAt)))
        .returning({ id: commissions.id }),
    ]);
    if (!added?.length) return;
    await db.insert(orderEvents).values({ orderId: order.id, type: "paid", message: `Pago final: ${eur(amount)}`, data: { paymentIntent: pi } });
    await notify("commission", `Encargo #${c.id} pagado del todo`, `${c.name} · ${eur(amount)}. ${orderNumber(order.id)} ya se puede enviar.`, `/admin/orders/${order.id}`);
  }
}
