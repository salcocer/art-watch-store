import "server-only";
import Stripe from "stripe";
import { findProduct, isSoldOut, STORE } from "./catalog";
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
 * Turns cart lines into Stripe line items using catalog prices. Returns the
 * first line that can't be bought (removed from the catalog, or sold out).
 */
export function priceCart(lines: CartLine[], lang: "es" | "en") {
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = [];
  for (const line of lines) {
    const product = findProduct(line.slug);
    if (!product || isSoldOut(product)) return { unavailable: line };
    if (product.stock !== undefined && line.qty > product.stock) return { unavailable: line };
    items.push({
      quantity: line.qty,
      price_data: {
        currency: STORE.currency,
        unit_amount: product.price * 100,
        product_data: {
          name: product.name,
          description: product.tagline[lang],
          metadata: { slug: product.slug },
        },
      },
    });
  }
  return { items };
}

/** Creates a Stripe Checkout page for the whole cart. */
export async function createCheckoutSession(
  stripe: Stripe,
  input: { items: Stripe.Checkout.SessionCreateParams.LineItem[]; lang: "es" | "en"; baseUrl: string },
) {
  const { items, lang, baseUrl } = input;
  const prefix = lang === "es" ? "" : `/${lang}`;
  return stripe.checkout.sessions.create({
    mode: "payment",
    locale: lang,
    line_items: items,
    custom_fields: [
      {
        key: "gift_note",
        label: { type: "custom", custom: lang === "es" ? "Nota de regalo (opcional)" : "Gift note (optional)" },
        type: "text",
        optional: true,
        text: { maximum_length: 200 },
      },
    ],
    payment_intent_data: { description: `${STORE.name} order` },
    ...checkoutShipping(lang),
    phone_number_collection: { enabled: true },
    allow_promotion_codes: true,
    success_url: `${baseUrl}${prefix}/thanks?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}${prefix}/collections/all?cart=open`,
  });
}
