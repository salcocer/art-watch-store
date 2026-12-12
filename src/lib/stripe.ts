import "server-only";
import Stripe from "stripe";
import { findProduct, isSoldOut, STORE, type Product } from "./catalog";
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

// Stripe Tax product codes (https://docs.stripe.com/tax/tax-codes). Watches have
// their own; straps and storage cases are general physical goods.
const TAX_CODE: Record<Product["kind"], string> = {
  watch: "txcd_30060016",
  strap: "txcd_99999999",
  storage: "txcd_99999999",
};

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
        // Catalog prices already include VAT; Stripe Tax works it out of them.
        tax_behavior: "inclusive",
        product_data: {
          tax_code: TAX_CODE[product.kind],
          name: product.name,
          description: product.tagline[lang],
          metadata: { slug: product.slug },
        },
      },
    });
  }
  return { items };
}

/** Creates a Checkout Session for the whole cart, paid in the form on /checkout. */
export async function createCheckoutSession(
  stripe: Stripe,
  input: { items: Stripe.Checkout.SessionCreateParams.LineItem[]; lang: "es" | "en"; baseUrl: string },
) {
  const { items, lang, baseUrl } = input;
  const prefix = lang === "es" ? "" : `/${lang}`;
  return stripe.checkout.sessions.create({
    ui_mode: "form",
    mode: "payment",
    locale: lang,
    // Groups these sessions in the Stripe dashboard (set in Checkout Studio).
    integration_identifier: "custom_embedded_web_0001",
    line_items: items,
    // VAT for the buyer's country, collected only where the business has a
    // tax registration in Stripe (Dashboard → Tax → Registrations).
    automatic_tax: { enabled: true },
    // Shows prices in the buyer's own currency (Poland, Sweden...); you're paid in euros.
    adaptive_pricing: { enabled: true },
    billing_address_collection: "auto",
    submit_type: "auto",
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
    // Where the form sends the shopper after paying.
    return_url: `${baseUrl}${prefix}/thanks?session_id={CHECKOUT_SESSION_ID}`,
  });
}
