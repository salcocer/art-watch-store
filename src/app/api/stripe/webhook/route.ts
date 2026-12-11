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
      if (session.payment_status === "paid") await fulfill(stripe, session);
      break;
    }
  }

  return NextResponse.json({ received: true });
}

async function fulfill(stripe: Stripe, session: Stripe.Checkout.Session) {
  const { data: lines } = await stripe.checkout.sessions.listLineItems(session.id, { limit: 50 });
  const notes = Object.fromEntries((session.custom_fields ?? []).map((f) => [f.key, f.text?.value ?? ""]));
  console.log("order paid", {
    session: session.id,
    email: session.customer_details?.email,
    total: session.amount_total,
    currency: session.currency,
    items: lines.map((l) => `${l.quantity} × ${l.description}`),
    bespokeIdea: notes.bespoke_idea || undefined,
    giftNote: notes.gift_note || undefined,
    shipping: session.collected_information?.shipping_details,
  });
}
