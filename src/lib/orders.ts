import "server-only";
import { and, eq, inArray, sql } from "drizzle-orm";
import type Stripe from "stripe";
import { getDb } from "@/db";
import { runBatch } from "@/db/batch";
import { checkoutSessions, materials, orderEvents, orderItems, orders, productMaterials, products, stockMovements, stockReservations, type Address, type OrderStatus } from "@/db/schema";
import { notify } from "./admin/notify";
import { addBusinessDays, eur, orderNumber } from "./admin/format";
import { getStoreSettings } from "./catalog-server";
import { sendMail } from "./mail";

// Orders are created from Stripe's webhook (src/app/api/stripe/webhook). Stripe
// stays the record of the payment; the orders table is the record of the order:
// its production, shipping, edition numbers and history.

export async function orderEvent(orderId: number, type: string, message: string, actorId?: number | null, data?: Record<string, unknown>) {
  const db = await getDb();
  await db.insert(orderEvents).values({ orderId, type, message, actorId: actorId ?? null, data: data ?? null });
}

/**
 * Converts an amount in the currency the customer paid to the store currency,
 * using the session's own totals (Adaptive Pricing can change the currency).
 */
function toStoreCurrency(session: Stripe.Checkout.Session) {
  const cc = session.currency_conversion;
  if (!cc || !session.amount_total) return (n: number) => n;
  const ratio = cc.amount_total / session.amount_total;
  return (n: number) => Math.round(n * ratio);
}

/** Creates (or updates) the order for a completed Checkout Session. Safe to call twice. */
export async function recordCheckout(stripe: Stripe, sessionId: string) {
  // Read it fresh: events can arrive late, twice, or out of order.
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["line_items.data.price.product", "discounts.promotion_code", "payment_intent.latest_charge.balance_transaction"],
  });
  if (session.mode !== "payment" || session.status !== "complete") return null;
  if (session.metadata?.commission_id) return null; // Bespoke payments are handled in commissions.ts.

  const paid = session.payment_status !== "unpaid";
  const status: OrderStatus = paid ? "paid" : "awaiting_payment";
  const conv = toStoreCurrency(session);
  const store = await getStoreSettings();
  const lines = session.line_items?.data ?? [];
  const pi = typeof session.payment_intent === "object" ? session.payment_intent : null;
  const charge = pi && typeof pi.latest_charge === "object" ? pi.latest_charge : null;
  const bt = charge && typeof charge.balance_transaction === "object" ? charge.balance_transaction : null;
  const promo = session.discounts?.[0]?.promotion_code;
  const shipping = session.collected_information?.shipping_details;
  const giftNote = session.custom_fields?.find((f) => f.key === "gift_note")?.text?.value || null;
  const now = new Date();

  const db = await getDb();
  type Order = typeof orders.$inferSelect;
  type Result = { order: Order; created: boolean; becamePaid: boolean; oversold: string[] };

  /** The order already exists: only move forward (a late "completed" event can't undo "paid"). */
  async function moveForward(existing: Order): Promise<Result> {
    if (existing.status === "awaiting_payment" && paid) {
      const [updated] = await db
        .update(orders)
        .set({ status: "paid", paidAt: now, dueAt: addBusinessDays(now, store.buildDaysMax), updatedAt: now })
        .where(and(eq(orders.id, existing.id), eq(orders.status, "awaiting_payment")))
        .returning();
      if (updated) {
        await db.insert(orderEvents).values({ orderId: existing.id, type: "paid", message: "Pago confirmado" });
        return { order: updated, created: false, becamePaid: true, oversold: [] as string[] };
      }
    }
    return { order: existing, created: false, becamePaid: false, oversold: [] as string[] };
  }

  const items = lines.map((line) => {
    const product = line.price?.product;
    const slug = product && typeof product === "object" && !("deleted" in product && product.deleted) ? (product as Stripe.Product).metadata.slug : undefined;
    return { line, slug, qty: line.quantity ?? 1 };
  });
  const withProduct = items.filter((i): i is typeof i & { slug: string } => Boolean(i.slug));

  async function create(): Promise<Result> {
    // 1. Create the order and take the stock, atomically (D1 runs a batch as one transaction).
    //    A second event for the same session fails here on the unique stripe_session_id,
    //    and then nothing in the batch is written.
    let created: unknown[];
    try {
      created = await runBatch(db, [
        db
          .insert(orders)
          .values({
            stripeSessionId: session.id,
            paymentIntentId: pi?.id ?? (typeof session.payment_intent === "string" ? session.payment_intent : null),
            livemode: session.livemode,
            status,
            email: session.customer_details?.email ?? null,
            name: shipping?.name ?? session.customer_details?.name ?? null,
            phone: session.customer_details?.phone ?? null,
            locale: session.locale ?? null,
            shippingAddress: shipping ? { name: shipping.name, ...shipping.address } : null,
            country: shipping?.address?.country ?? session.customer_details?.address?.country ?? null,
            currency: session.currency_conversion?.source_currency ?? session.currency ?? "eur",
            presentmentCurrency: session.currency_conversion ? session.currency : null,
            presentmentTotal: session.currency_conversion ? session.amount_total : null,
            subtotal: conv(session.amount_subtotal ?? 0),
            tax: conv(session.total_details?.amount_tax ?? 0),
            shippingAmount: conv(session.total_details?.amount_shipping ?? 0),
            discount: conv(session.total_details?.amount_discount ?? 0),
            total: conv(session.amount_total ?? 0),
            fee: bt?.fee ?? null,
            promoCode: promo && typeof promo === "object" ? promo.code : null,
            giftNote,
            paidAt: paid ? now : null,
            dueAt: paid ? addBusinessDays(now, store.buildDaysMax) : null,
          })
          .returning(),
        // Stock down (made-to-order pieces have none: NULL stays NULL); limited editions numbered.
        ...withProduct.map((i) =>
          db
            .update(products)
            .set({
              stock: sql`${products.stock} - ${i.qty}`,
              editionsSold: sql`CASE WHEN ${products.edition} > 0 THEN ${products.editionsSold} + ${i.qty} ELSE ${products.editionsSold} END`,
              updatedAt: now,
            })
            .where(eq(products.slug, i.slug))
            .returning({ name: products.name, stock: products.stock, edition: products.edition, editionsSold: products.editionsSold }),
        ),
      ]);
    } catch (error) {
      const [again] = await db.select().from(orders).where(eq(orders.stripeSessionId, session.id));
      if (!again) throw error;
      return moveForward(again);
    }

    {
      const [orderRows, ...productRows] = created as [Order[], ...{ name: string; stock: number | null; edition: number | null; editionsSold: number }[][]];
      const order = orderRows[0]!;
      const after = new Map(withProduct.map((i, n) => [i.slug, productRows[n]?.[0]]));
      const parts = withProduct.length ? await db.select().from(productMaterials).where(inArray(productMaterials.productSlug, withProduct.map((i) => i.slug))) : [];
      const oversold: string[] = [];

      // 2. Everything else about the order, in one batch.
      await runBatch(db, [
        ...items.map((i) => {
          const p = i.slug ? after.get(i.slug) : undefined;
          if (p && p.stock != null && p.stock < 0) oversold.push(p.name);
          return db.insert(orderItems).values({
            orderId: order.id,
            productSlug: i.slug ?? null,
            name: i.line.description ?? "Artículo",
            quantity: i.qty,
            unitAmount: conv(i.line.price?.unit_amount ?? 0),
            total: conv(i.line.amount_total),
            tax: conv(i.line.amount_tax),
            editionNumbers: p?.edition ? Array.from({ length: i.qty }, (_, k) => p.editionsSold - i.qty + k + 1) : null,
          });
        }),
        ...withProduct
          .filter((i) => after.get(i.slug)?.stock != null)
          .map((i) => db.insert(stockMovements).values({ productSlug: i.slug, delta: -i.qty, reason: "sale", orderId: order.id })),
        // Parts this product uses (base watch, strap, box) come out of materials.
        ...parts.map((part) => {
          const qty = withProduct.find((i) => i.slug === part.productSlug)!.qty;
          return db
            .update(materials)
            .set({ stock: sql`${materials.stock} - ${part.quantity * qty}` })
            .where(eq(materials.id, part.materialId));
        }),
        db
          .update(stockReservations)
          .set({ status: "converted" })
          .where(and(eq(stockReservations.checkoutSessionId, session.id), inArray(stockReservations.status, ["held", "released"]))),
        db.update(checkoutSessions).set({ status: "complete", closedAt: now, email: session.customer_details?.email ?? null }).where(eq(checkoutSessions.id, session.id)),
        db.insert(orderEvents).values({
          orderId: order.id,
          type: paid ? "paid" : "created",
          message: paid ? "Pedido pagado" : "Pedido creado; esperando a que se confirme el pago",
        }),
      ]);
      if (oversold.length) await db.update(orders).set({ oversold: true }).where(eq(orders.id, order.id));
      return { order, created: true, becamePaid: paid, oversold };
    }
  }

  const [existing] = await db.select().from(orders).where(eq(orders.stripeSessionId, session.id));
  const result = existing ? await moveForward(existing) : await create();

  if (result.created || result.becamePaid) {
    const o = result.order;
    const items = lines.map((l) => `${l.quantity} × ${l.description}`).join(", ");
    const customer = [o.name, o.email && `<${o.email}>`, o.phone].filter(Boolean).join(" ");
    const details = [items, customer, addressLines(o.shippingAddress), o.giftNote && `Nota de regalo: ${o.giftNote}`].filter(Boolean).join("\n\n");
    await notify("order", `${result.becamePaid ? "Nuevo pedido" : "Pedido pendiente de pago"} ${orderNumber(o.id)} · ${eur(o.total)}`, details, `/admin/orders/${o.id}`);
  }
  if (result.becamePaid) await emailOrderConfirmation(result.order);
  if (result.oversold.length) {
    await notify(
      "alert",
      `Vendido sin stock en ${orderNumber(result.order.id)}`,
      `${result.oversold.join(", ")}: se ha vendido más de lo que había. Revisa el pedido y el stock.`,
      `/admin/orders/${result.order.id}`,
    );
  }
  return result.order;
}

/** A shipping address as lines: name, street, postcode and city, country. */
function addressLines(a: Address | null) {
  if (!a) return "";
  return [a.name, a.line1, a.line2, [a.postal_code, a.city].filter(Boolean).join(" "), a.state, a.country].filter(Boolean).join("\n");
}

/**
 * The customer's confirmation once the order is paid, in their language, from
 * the shop's address (replies reach the shop's inbox): what they bought, the
 * total and where it's going. Stripe's own receipt is separate.
 */
async function emailOrderConfirmation(order: typeof orders.$inferSelect) {
  if (!order.email) return;
  const db = await getDb();
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
  const es = order.locale !== "en";
  const first = order.name?.split(" ")[0];
  const lines = [
    ...items.map((i) => `${i.quantity} × ${i.name} · ${eur(i.total)}`),
    ...(order.discount ? [`${es ? "Descuento" : "Discount"}: −${eur(order.discount)}`] : []),
    `${es ? "Envío" : "Shipping"}: ${order.shippingAmount ? eur(order.shippingAmount) : es ? "gratis" : "free"}`,
    `Total: ${eur(order.total)}${order.tax ? (es ? ` (IVA incluido: ${eur(order.tax)})` : ` (VAT included: ${eur(order.tax)})`) : ""}`,
  ].join("\n");
  const address = addressLines(order.shippingAddress);
  const text = es
    ? `Hola${first ? ` ${first}` : ""},\n\nGracias por tu pedido. El pago se ha completado y ya lo estamos preparando.\n\nPedido ${orderNumber(order.id)}\n${lines}${address ? `\n\nLo enviaremos a:\n${address}` : ""}\n\nTe escribiremos cuando salga hacia ti, con el número de seguimiento. Si tienes cualquier duda, responde a este email.\n\nNanudi`
    : `Hi${first ? ` ${first}` : ""},\n\nThank you for your order. Your payment is complete and we're getting it ready.\n\nOrder ${orderNumber(order.id)}\n${lines}${address ? `\n\nWe'll ship it to:\n${address}` : ""}\n\nWe'll write again when it's on its way, with the tracking number. If you have any question, just reply to this email.\n\nNanudi`;
  await sendMail({ to: order.email, subject: es ? `Pedido ${orderNumber(order.id)} confirmado · Nanudi` : `Order ${orderNumber(order.id)} confirmed · Nanudi`, text }).catch((e) =>
    console.error("order confirmation email failed", e),
  );
}

/** A delayed payment method (a bank debit, say) failed after checkout. */
export async function recordPaymentFailed(sessionId: string) {
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.stripeSessionId, sessionId));
  if (!order || order.status !== "awaiting_payment") return;
  await db.update(orders).set({ status: "payment_failed", updatedAt: new Date() }).where(eq(orders.id, order.id));
  await orderEvent(order.id, "payment_failed", "El pago ha fallado después del checkout");
  await restock(order.id, "cancel", null);
  await notify("order", `Pago fallido en ${orderNumber(order.id)}`, "El método de pago diferido no se ha completado. No hay que preparar el pedido.", `/admin/orders/${order.id}`);
}

/** A checkout closed without paying: its held pieces are free again. */
export async function recordCheckoutExpired(session: Stripe.Checkout.Session) {
  const db = await getDb();
  await db
    .update(stockReservations)
    .set({ status: "released" })
    .where(and(eq(stockReservations.checkoutSessionId, session.id), eq(stockReservations.status, "held")));
  await db
    .update(checkoutSessions)
    .set({ status: "expired", closedAt: new Date(), email: session.customer_details?.email ?? null })
    .where(and(eq(checkoutSessions.id, session.id), eq(checkoutSessions.status, "open")));
}

/** Puts an order's limited pieces back in stock (cancellation, failed payment, return). */
export async function restock(orderId: number, reason: "cancel" | "return", actorId: number | null, only?: { productSlug: string; quantity: number }[]) {
  const db = await getDb();
  const items = only ?? (await db.select().from(orderItems).where(eq(orderItems.orderId, orderId))).flatMap((i) => (i.productSlug ? [{ productSlug: i.productSlug, quantity: i.quantity }] : []));
  for (const item of items) {
    const [p] = await db
      .update(products)
      .set({ stock: sql`${products.stock} + ${item.quantity}`, updatedAt: new Date() })
      .where(and(eq(products.slug, item.productSlug), sql`${products.stock} is not null`))
      .returning({ id: products.id });
    if (p) await db.insert(stockMovements).values({ productSlug: item.productSlug, delta: item.quantity, reason, orderId, actorId });
  }
}

/** Keeps refunds made in Stripe's Dashboard in step with the order. */
export async function recordChargeRefunded(charge: Stripe.Charge) {
  const piId = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!piId) return;
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.paymentIntentId, piId));
  if (!order) return;
  // charge amounts are in the currency the customer paid.
  const ratio = order.presentmentTotal ? order.total / order.presentmentTotal : 1;
  const refunded = Math.min(order.total, Math.round(charge.amount_refunded * ratio));
  if (refunded === order.refunded) return;
  const full = charge.refunded;
  await db
    .update(orders)
    .set({ refunded, status: full ? "refunded" : order.status, updatedAt: new Date() })
    .where(eq(orders.id, order.id));
  await orderEvent(order.id, "refund", full ? `Reembolsado del todo (${eur(refunded)})` : `Reembolso parcial: ${eur(refunded)} en total`);
}
