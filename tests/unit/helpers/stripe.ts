import type Stripe from "stripe";

/** A paid Checkout Session for one product, as Stripe returns it with the expansions recordCheckout asks for. */
export function paidSession(overrides: Partial<Stripe.Checkout.Session> = {}, slug = "sora", quantity = 1) {
  return {
    id: "cs_test_order",
    object: "checkout.session",
    mode: "payment",
    status: "complete",
    payment_status: "paid",
    livemode: false,
    locale: "es",
    currency: "eur",
    amount_subtotal: 11900 * quantity,
    amount_total: 11900 * quantity,
    total_details: { amount_tax: 2065 * quantity, amount_shipping: 0, amount_discount: 0 },
    customer_details: { email: "ana@example.com", name: "Ana", phone: null, address: { country: "ES" } },
    collected_information: { shipping_details: { name: "Ana", address: { line1: "Calle 1", city: "Madrid", postal_code: "28001", country: "ES" } } },
    line_items: {
      data: [{ quantity, description: "Reloj", amount_total: 11900 * quantity, amount_tax: 2065 * quantity, price: { unit_amount: 11900, product: { id: "prod_1", metadata: { slug } } } }],
    },
    payment_intent: { id: "pi_test", latest_charge: { balance_transaction: { fee: 300 } } },
    discounts: [],
    custom_fields: [],
    metadata: {},
    ...overrides,
  } as unknown as Stripe.Checkout.Session;
}

/** A Stripe client whose checkout.sessions.retrieve returns these sessions by id. */
export function stripeReturning(...sessions: Stripe.Checkout.Session[]) {
  const retrieve = async (id: string) => {
    const s = sessions.find((x) => x.id === id);
    if (!s) throw new Error(`No such checkout session: ${id}`);
    return s;
  };
  return { checkout: { sessions: { retrieve } } } as unknown as Stripe;
}
