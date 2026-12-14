import "server-only";
import { and, eq, inArray, notInArray } from "drizzle-orm";
import Stripe from "stripe";
import { getDb } from "@/db";
import { checkoutSessions, products, stockReservations } from "@/db/schema";
import type { CartLine } from "./schemas";
import { checkoutShipping } from "./shipping";
import type { StoreSettings } from "./store";

let client: Stripe | null | undefined;

/** Returns null until STRIPE_SECRET_KEY is set, so checkout explains it opens soon. */
export function getStripe(): Stripe | null {
  if (client !== undefined) return client;
  const key = process.env.STRIPE_SECRET_KEY;
  // Workers have no Node https client: Stripe's fetch client works everywhere.
  client = key ? new Stripe(key, { httpClient: Stripe.createFetchHttpClient() }) : null;
  return client;
}

// Stripe Tax product codes (https://docs.stripe.com/tax/tax-codes). Watches have
// their own; straps and storage cases are general physical goods. A product's
// own tax code (set in the admin panel) wins.
export const TAX_CODE: Record<string, string> = {
  watch: "txcd_30060016",
  strap: "txcd_99999999",
  storage: "txcd_99999999",
};

/** Checkout holds pieces for this long; Stripe's minimum session life is 30 minutes. */
const HOLD_MS = 31 * 60 * 1000;

type ProductRow = typeof products.$inferSelect;

export type Reserved =
  | { ok: true; rows: ProductRow[]; lines: CartLine[]; reservationIds: number[]; released: string[] }
  | { ok: false; unavailable: string };

/**
 * Checks every line against the database and holds limited pieces for this
 * cart while its checkout is open. Replaces this cart's earlier holds, so
 * editing the cart or reloading checkout doesn't lock pieces twice.
 *
 * D1 has no transactions or row locks. Each hold is one statement that only
 * inserts if the stock minus everyone else's live holds covers it; D1 runs
 * writes one at a time, so two checkouts can't both take the last piece.
 */
export async function reserveCart(rawLines: CartLine[], cartToken: string): Promise<Reserved> {
  // One line per product.
  const qty = new Map<string, number>();
  for (const l of rawLines) qty.set(l.slug, (qty.get(l.slug) ?? 0) + l.qty);
  const lines = [...qty].map(([slug, n]) => ({ slug, qty: n }));
  const slugs = lines.map((l) => l.slug);

  const db = await getDb();
  const rows = await db.select().from(products).where(inArray(products.slug, slugs));
  for (const line of lines) {
    const row = rows.find((r) => r.slug === line.slug);
    if (!row || row.status !== "published") return { ok: false, unavailable: line.slug };
  }

  // Hold the limited pieces (made-to-order ones have no stock to hold), all in one batch.
  const limited = lines.filter((l) => rows.find((r) => r.slug === l.slug)!.stock != null);
  const now = Date.now();
  // D1's own batch (Drizzle can't batch raw statements): ?1 cart, ?2 product, ?3 quantity, ?4 expiry, ?5 now.
  const hold = db.$client.prepare(`
    INSERT INTO stock_reservations (cart_token, product_slug, quantity, status, expires_at, created_at)
    SELECT ?1, ?2, ?3, 'held', ?4, ?5
    WHERE (SELECT stock FROM products WHERE slug = ?2 AND status = 'published')
      - (SELECT coalesce(sum(quantity), 0) FROM stock_reservations
         WHERE product_slug = ?2 AND status = 'held' AND expires_at > ?5 AND cart_token <> ?1)
      >= ?3
    RETURNING id`);
  const results = limited.length
    ? (await db.$client.batch<{ id: number }>(limited.map((l) => hold.bind(cartToken, l.slug, l.qty, now + HOLD_MS, now)))).map((r) => r.results)
    : [];
  const ids = results.flatMap((r) => r.map((x) => x.id));
  const short = limited.find((_, i) => !results[i]!.length);
  if (short) {
    // Undo this attempt's holds; the cart's earlier ones stay as they were.
    if (ids.length) await db.update(stockReservations).set({ status: "released" }).where(inArray(stockReservations.id, ids));
    return { ok: false, unavailable: short.slug };
  }

  // Now release this cart's earlier holds.
  const released = await db
    .update(stockReservations)
    .set({ status: "released" })
    .where(and(eq(stockReservations.cartToken, cartToken), eq(stockReservations.status, "held"), ids.length ? notInArray(stockReservations.id, ids) : undefined))
    .returning({ session: stockReservations.checkoutSessionId });

  return {
    ok: true,
    rows,
    lines,
    reservationIds: ids,
    released: [...new Set(released.flatMap((r) => (r.session ? [r.session] : [])))],
  };
}

/** Turns reserved lines into Stripe line items, priced from the database. */
export function lineItems(rows: ProductRow[], lines: CartLine[], lang: "es" | "en", currency: string) {
  return lines.map((line): Stripe.Checkout.SessionCreateParams.LineItem => {
    const p = rows.find((r) => r.slug === line.slug)!;
    return {
      quantity: line.qty,
      price_data: {
        currency,
        unit_amount: p.priceCents,
        // Catalog prices already include VAT; Stripe Tax works it out of them.
        tax_behavior: "inclusive",
        product_data: {
          tax_code: p.taxCode ?? TAX_CODE[p.kind] ?? "txcd_99999999",
          name: p.name,
          description: p.tagline[lang],
          metadata: { slug: p.slug },
        },
      },
    };
  });
}

/** Creates a Checkout Session for the whole cart, paid in the form on /checkout. */
export async function createCheckoutSession(
  stripe: Stripe,
  input: {
    reserved: Extract<Reserved, { ok: true }>;
    cartToken: string;
    lang: "es" | "en";
    baseUrl: string;
    store: StoreSettings;
  },
) {
  const { reserved, cartToken, lang, baseUrl, store } = input;
  const prefix = lang === "es" ? "" : `/${lang}`;
  const db = await getDb();

  let session: Stripe.Checkout.Session;
  try {
    session = await stripe.checkout.sessions.create({
      ui_mode: "form",
      mode: "payment",
      locale: lang,
      // Groups these sessions in the Stripe dashboard (set in Checkout Studio).
      integration_identifier: "custom_embedded_web_0001",
      line_items: lineItems(reserved.rows, reserved.lines, lang, store.currency),
      // Held pieces are released when Stripe expires the session (checkout.session.expired).
      expires_at: Math.floor((Date.now() + HOLD_MS) / 1000),
      metadata: { cart_token: cartToken },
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
      payment_intent_data: { description: `${store.name} order` },
      ...checkoutShipping(lang, store),
      phone_number_collection: { enabled: true },
      allow_promotion_codes: true,
      // Where the form sends the shopper after paying.
      return_url: `${baseUrl}${prefix}/thanks?session_id={CHECKOUT_SESSION_ID}`,
    });
  } catch (error) {
    if (reserved.reservationIds.length) {
      await db.update(stockReservations).set({ status: "released" }).where(inArray(stockReservations.id, reserved.reservationIds));
    }
    throw error;
  }

  // Attach the holds to this session. If a newer checkout from the same cart
  // already released them, this session is stale: expire it.
  if (reserved.reservationIds.length) {
    const attached = await db
      .update(stockReservations)
      .set({ checkoutSessionId: session.id })
      .where(and(inArray(stockReservations.id, reserved.reservationIds), eq(stockReservations.status, "held")))
      .returning({ id: stockReservations.id });
    if (attached.length < reserved.reservationIds.length) {
      await stripe.checkout.sessions.expire(session.id).catch(() => {});
      return null;
    }
  }

  await db
    .insert(checkoutSessions)
    .values({ id: session.id, cartToken, locale: lang, items: reserved.lines, totalCents: session.amount_total ?? 0 })
    .onConflictDoNothing();

  // Close the cart's previous checkout so its pieces are free right away.
  await Promise.all(reserved.released.map((id) => stripe.checkout.sessions.expire(id).catch(() => {})));
  return session;
}
