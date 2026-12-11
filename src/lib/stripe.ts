import "server-only";
import Stripe from "stripe";
import { findProduct, STORE } from "./catalog";
import type { CartLine } from "./schemas";
import { checkoutShipping } from "./shipping";

let client: Stripe | null | undefined;

/** Returns null until STRIPE_SECRET_KEY is set, so checkout explains it opens soon. */
export function getStripe(): Stripe | null {
  if (client !== undefined) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  client = key ? new Stripe(key) : null;
  return client;
}

/**
 * Turns cart lines into Stripe line items using catalog prices, or returns
 * the first line that no longer exists.
 */
export function priceCart(lines: CartLine[]) {
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  let subtotal = 0;
  let hasBespoke = false;
  for (const line of lines) {
    const product = findProduct(line.slug);
    const option = product?.options.find((o) => o.id === line.optionId);
    if (!product || !option) return { missing: line };
    subtotal += option.price * line.qty;
    hasBespoke ||= product.kind === "bespoke";
    items.push({
      quantity: line.qty,
      price_data: {
        currency: STORE.currency,
        unit_amount: option.price * 100,
        product_data: {
          name: product.name,
          description: option.label,
          metadata: { slug: product.slug, option: option.id },
        },
      },
    });
  }
  return { items, subtotal, hasBespoke };
}

interface CheckoutInput {
  items: Stripe.Checkout.SessionCreateParams.LineItem[];
  subtotal: number;
  hasBespoke: boolean;
  baseUrl: string;
}

/** Creates a Stripe Checkout page for the whole cart. */
export async function createCheckoutSession(stripe: Stripe, input: CheckoutInput) {
  const { items, subtotal, hasBespoke, baseUrl } = input;
  const customFields: Stripe.Checkout.SessionCreateParams.CustomField[] = [];
  if (hasBespoke) {
    customFields.push({
      key: "bespoke_idea",
      label: { type: "custom", custom: "Your bespoke idea" },
      type: "text",
      text: { maximum_length: 255 },
    });
  }
  customFields.push({
    key: "gift_note",
    label: { type: "custom", custom: "Gift note (optional)" },
    type: "text",
    optional: true,
    text: { maximum_length: 200 },
  });

  return stripe.checkout.sessions.create({
    mode: "payment",
    line_items: items,
    custom_fields: customFields,
    payment_intent_data: { description: `${STORE.name} order` },
    ...checkoutShipping(subtotal),
    phone_number_collection: { enabled: true },
    allow_promotion_codes: true,
    success_url: `${baseUrl}/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/shop?cart=open`,
  });
}
