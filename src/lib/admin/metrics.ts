import "server-only";
import { and, count, desc, eq, gte, inArray, isNotNull, lt, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { checkoutSessions, orderItems, orders, webhookEvents } from "@/db/schema";
import { EU } from "./format";

// Numbers for the dashboard and the finance page. Revenue counts paid orders
// (including those later shipped, delivered or partly refunded), net of refunds.

const COUNTED = ["paid", "in_production", "ready", "shipped", "delivered", "refunded"] as const;

export function since(days: number) {
  return new Date(Date.now() - days * 86400000);
}

export function startOfDay() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function startOfYear(year = new Date().getFullYear()) {
  return new Date(Date.UTC(year, 0, 1));
}

export async function revenue(from: Date, to = new Date()) {
  const db = await getDb();
  const [r] = await db
    .select({
      orders: count(),
      gross: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
      refunded: sql<number>`coalesce(sum(${orders.refunded}), 0)::int`,
      tax: sql<number>`coalesce(sum(${orders.tax}), 0)::int`,
      fees: sql<number>`coalesce(sum(${orders.fee}), 0)::int`,
    })
    .from(orders)
    .where(and(inArray(orders.status, [...COUNTED]), gte(orders.paidAt, from), lte(orders.paidAt, to)));
  const g = r ?? { orders: 0, gross: 0, refunded: 0, tax: 0, fees: 0 };
  return { ...g, net: g.gross - g.refunded, aov: g.orders ? Math.round(g.gross / g.orders) : 0 };
}

export async function bestSellers(from: Date, limit = 8) {
  const db = await getDb();
  return db
    .select({ slug: orderItems.productSlug, name: orderItems.name, qty: sql<number>`sum(${orderItems.quantity})::int`, total: sql<number>`sum(${orderItems.total})::int` })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(and(inArray(orders.status, [...COUNTED]), gte(orders.paidAt, from)))
    .groupBy(orderItems.productSlug, orderItems.name)
    .orderBy(desc(sql`sum(${orderItems.quantity})`))
    .limit(limit);
}

export async function byCountry(from: Date, to = new Date()) {
  const db = await getDb();
  return db
    .select({
      country: orders.country,
      orders: count(),
      total: sql<number>`coalesce(sum(${orders.total} - ${orders.refunded}), 0)::int`,
      tax: sql<number>`coalesce(sum(${orders.tax}), 0)::int`,
    })
    .from(orders)
    .where(and(inArray(orders.status, [...COUNTED]), gte(orders.paidAt, from), lte(orders.paidAt, to)))
    .groupBy(orders.country)
    .orderBy(desc(sql`sum(${orders.total})`));
}

/** Revenue per month for a year, in cents. */
export async function monthly(year = new Date().getFullYear()) {
  const db = await getDb();
  const rows = await db
    .select({
      month: sql<number>`extract(month from ${orders.paidAt})::int`,
      gross: sql<number>`coalesce(sum(${orders.total}), 0)::int`,
      refunded: sql<number>`coalesce(sum(${orders.refunded}), 0)::int`,
      tax: sql<number>`coalesce(sum(${orders.tax}), 0)::int`,
      fees: sql<number>`coalesce(sum(${orders.fee}), 0)::int`,
      orders: count(),
    })
    .from(orders)
    .where(and(inArray(orders.status, [...COUNTED]), gte(orders.paidAt, startOfYear(year)), lt(orders.paidAt, startOfYear(year + 1))))
    .groupBy(sql`extract(month from ${orders.paidAt})`);
  return Array.from({ length: 12 }, (_, i) => rows.find((r) => r.month === i + 1) ?? { month: i + 1, gross: 0, refunded: 0, tax: 0, fees: 0, orders: 0 });
}

/**
 * Sales to consumers in other EU countries this calendar year, without VAT and
 * net of refunds: the figure the €10,000 distance-selling threshold measures.
 */
export async function euDistanceSales(year = new Date().getFullYear(), home = "ES") {
  const db = await getDb();
  const others = EU.filter((c) => c !== home);
  const [r] = await db
    .select({
      // Refunds reduce the sale in proportion, VAT included.
      net: sql<number>`coalesce(sum((${orders.total} - ${orders.tax}) * (1 - ${orders.refunded}::float / greatest(${orders.total}, 1))), 0)::int`,
      orders: count(),
    })
    .from(orders)
    .where(and(inArray(orders.status, [...COUNTED]), inArray(orders.country, others), gte(orders.paidAt, startOfYear(year)), lt(orders.paidAt, startOfYear(year + 1))));
  return { net: r?.net ?? 0, orders: r?.orders ?? 0, threshold: 10_000_00 };
}

export async function checkoutConversion(from: Date) {
  const db = await getDb();
  const rows = await db
    .select({ status: checkoutSessions.status, n: count() })
    .from(checkoutSessions)
    .where(gte(checkoutSessions.createdAt, from))
    .groupBy(checkoutSessions.status);
  const n = (s: string) => rows.find((r) => r.status === s)?.n ?? 0;
  const started = rows.reduce((a, r) => a + r.n, 0);
  return { started, completed: n("complete"), expired: n("expired"), open: n("open"), rate: started ? n("complete") / started : 0 };
}

export async function lastWebhook() {
  const db = await getDb();
  const [last] = await db.select().from(webhookEvents).where(isNotNull(webhookEvents.processedAt)).orderBy(desc(webhookEvents.receivedAt)).limit(1);
  const [failed] = await db.select({ n: count() }).from(webhookEvents).where(and(isNotNull(webhookEvents.error), sql`${webhookEvents.processedAt} is null`));
  return { last: last ?? null, failed: failed?.n ?? 0 };
}
