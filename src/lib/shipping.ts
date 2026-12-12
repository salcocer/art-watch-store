import "server-only";
import type Stripe from "stripe";
import type { StoreSettings } from "./store";

type Country = Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry;

// Spain first, then the rest of the European Union. Add countries here to ship further.
export const SHIP_COUNTRIES: Country[] = [
  "ES", "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE",
  "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "SE",
];

/** Shipping settings for a checkout page: one flat rate (free by default). */
export function checkoutShipping(lang: "es" | "en", store: StoreSettings) {
  const fee = store.shippingFee;
  const name = fee > 0 ? (lang === "es" ? "Envío con seguimiento" : "Tracked shipping") : lang === "es" ? "Envío gratis con seguimiento" : "Free tracked shipping";
  return {
    shipping_address_collection: { allowed_countries: SHIP_COUNTRIES },
    shipping_options: [
      {
        shipping_rate_data: {
          type: "fixed_amount" as const,
          display_name: name,
          fixed_amount: { amount: Math.round(fee * 100), currency: store.currency },
          tax_behavior: "inclusive" as const,
          tax_code: "txcd_92010001", // Shipping
          delivery_estimate: {
            // Painting time plus 1–6 days in transit.
            minimum: { unit: "business_day" as const, value: store.buildDaysMin + 1 },
            maximum: { unit: "business_day" as const, value: store.buildDaysMax + 6 },
          },
        },
      },
    ],
  };
}
