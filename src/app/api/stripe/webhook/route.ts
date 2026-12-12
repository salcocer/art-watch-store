import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { jsonError } from "@/lib/http";
import { getStripe } from "@/lib/stripe";

// Stripe calls this when a payment completes. Orders live in the Stripe
// dashboard (Payments), so for now this only logs them. It's the place to add
// an order database, a confirmation email, or a message to your phone.
export async function POST(request: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return jsonError("Webhook not configured", 503);

  const signature = request.headers.get("stripe-signature");
  if (!signature) return jsonError("Missing signature", 400);

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, secret);
  } catch {
    return jsonError("Invalid signature", 400);
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      // "no_payment_required" is an order too: a 100% promotion code.
      if (session.payment_status !== "unpaid") await fulfill(stripe, session);
      break;
    }
    case "checkout.session.async_payment_failed": {
      // A delayed method (a bank debit, say) failed after checkout: no order.
      const session = event.data.object;
      console.warn("order payment failed", { session: session.id, email: session.customer_details?.email });
      break;
    }
  }

  return NextResponse.json({ received: true });
}

async function fulfill(stripe: Stripe, event: Stripe.Checkout.Session) {
  // Read the session fresh: events can arrive late, twice, or out of order.
  const session = await stripe.checkout.sessions.retrieve(event.id);
  if (session.payment_status === "unpaid") return;
  const { data: lines } = await stripe.checkout.sessions.listLineItems(session.id, { limit: 50 });
  const notes = Object.fromEntries((session.custom_fields ?? []).map((f) => [f.key, f.text?.value ?? ""]));
  console.log("order paid", {
    session: session.id,
    email: session.customer_details?.email,
    total: session.amount_total,
    vat: session.total_details?.amount_tax,
    currency: session.currency,
    items: lines.map((l) => `${l.quantity} × ${l.description}`),
    giftNote: notes.gift_note || undefined,
    shipping: session.collected_information?.shipping_details,
  });
}
