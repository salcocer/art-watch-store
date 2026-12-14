import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getDb } from "@/db";
import { webhookEvents } from "@/db/schema";
import { notify } from "@/lib/admin/notify";
import { eur } from "@/lib/admin/format";
import { recordCommissionPayment } from "@/lib/commissions";
import { jsonError } from "@/lib/http";
import { recordChargeRefunded, recordCheckout, recordCheckoutExpired, recordPaymentFailed } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";

// Stripe calls this when something happens to a payment. Each event is handled
// once (webhook_events), and the objects are read fresh from Stripe rather than
// trusted from the event. Events this needs (Dashboard → Developers → Webhooks):
// checkout.session.completed, checkout.session.async_payment_succeeded,
// checkout.session.async_payment_failed, checkout.session.expired,
// charge.refunded, charge.dispute.created.
const cryptoProvider = Stripe.createSubtleCryptoProvider();

export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return jsonError("Webhook not configured", 503);

  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonError("Missing signature", 400);

  let event: Stripe.Event;
  try {
    // Web Crypto, so it works on Cloudflare Workers too.
    event = await stripe.webhooks.constructEventAsync(await request.text(), signature, secret, undefined, cryptoProvider);
  } catch {
    return jsonError("Invalid signature", 400);
  }

  const db = await getDb();
  const [seen] = await db.select().from(webhookEvents).where(eq(webhookEvents.id, event.id));
  if (seen?.processedAt) return NextResponse.json({ received: true, duplicate: true });
  if (!seen) await db.insert(webhookEvents).values({ id: event.id, type: event.type, livemode: event.livemode }).onConflictDoNothing();

  try {
    await handle(stripe, event);
    await db.update(webhookEvents).set({ processedAt: new Date(), error: null }).where(eq(webhookEvents.id, event.id));
  } catch (error) {
    console.error("webhook failed", event.type, error);
    await db
      .update(webhookEvents)
      .set({ error: String(error instanceof Error ? error.message : error).slice(0, 500) })
      .where(eq(webhookEvents.id, event.id));
    // An error makes Stripe retry later.
    return jsonError("Handler failed", 500);
  }
  return NextResponse.json({ received: true });
}

async function handle(stripe: Stripe, event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (session.metadata?.commission_id) await recordCommissionPayment(stripe, session.id);
      else await recordCheckout(stripe, session.id);
      break;
    }
    case "checkout.session.async_payment_failed":
      await recordPaymentFailed(event.data.object.id);
      break;
    case "checkout.session.expired":
      await recordCheckoutExpired(event.data.object);
      break;
    case "charge.refunded":
      await recordChargeRefunded(event.data.object);
      break;
    case "charge.dispute.created": {
      const dispute = event.data.object;
      await notify(
        "alert",
        `Disputa abierta: ${eur(dispute.amount, dispute.currency)}`,
        `Un cliente ha disputado un cargo (motivo: ${dispute.reason}). Responde en el Dashboard de Stripe antes de la fecha límite.`,
        "/admin/orders",
      );
      break;
    }
  }
}
