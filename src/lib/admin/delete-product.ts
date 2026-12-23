import { and, eq, gt, sql } from "drizzle-orm";
import type { DB } from "@/db";
import { runBatch } from "@/db/batch";
import { checkoutSessions, collections, orderItems, productMaterials, products, stockMovements, stockReservations } from "@/db/schema";

// Deleting a product for good. Only products that never had an order: order
// lines point to them by slug, so a sold product can only be archived.

/** Longer than a checkout session lives (src/lib/stripe.ts), in case its "expired" event never arrived. */
const OPEN_CHECKOUT_MS = 60 * 60 * 1000;

export type DeleteResult = { ok: true; name: string } | { ok: false; reason: "missing" | "ordered" | "paying" };

export async function deleteUnsoldProduct(db: DB, slug: string): Promise<DeleteResult> {
  const now = new Date();
  const ordered = sql`exists (select 1 from ${orderItems} where ${orderItems.productSlug} = ${slug})`;
  // Someone paying: a live hold on a limited piece, or (made to order, nothing to hold) an open checkout.
  const held = sql`exists (select 1 from ${stockReservations} where ${and(eq(stockReservations.productSlug, slug), eq(stockReservations.status, "held"), gt(stockReservations.expiresAt, now))})`;
  const open = sql`exists (select 1 from ${checkoutSessions}, json_each(${checkoutSessions.items}) as line where ${and(eq(checkoutSessions.status, "open"), gt(checkoutSessions.createdAt, new Date(now.getTime() - OPEN_CHECKOUT_MS)))} and json_extract(line.value, '$.slug') = ${slug})`;

  // One statement, so an order or a checkout can't slip in between the check and the delete.
  const [deleted] = await db
    .delete(products)
    .where(and(eq(products.slug, slug), sql`not ${ordered}`, sql`not ${held}`, sql`not ${open}`))
    .returning({ name: products.name });

  if (!deleted) {
    const [p] = await db.select({ ordered: ordered.mapWith(Boolean) }).from(products).where(eq(products.slug, slug));
    return { ok: false, reason: !p ? "missing" : p.ordered ? "ordered" : "paying" };
  }

  // A new product with the same name gets the same slug: it mustn't inherit any of this.
  const manual = (await db.select({ id: collections.id, rule: collections.rule }).from(collections)).flatMap(({ id, rule }) =>
    rule.type === "manual" && rule.slugs.includes(slug) ? [{ id, rule: { ...rule, slugs: rule.slugs.filter((s) => s !== slug) } }] : [],
  );
  await runBatch(db, [
    db.delete(stockMovements).where(eq(stockMovements.productSlug, slug)),
    db.delete(stockReservations).where(eq(stockReservations.productSlug, slug)),
    db.delete(productMaterials).where(eq(productMaterials.productSlug, slug)),
    ...manual.map((c) => db.update(collections).set({ rule: c.rule }).where(eq(collections.id, c.id))),
  ]);
  return { ok: true, name: deleted.name };
}
