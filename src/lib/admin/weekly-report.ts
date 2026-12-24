import "server-only";
import { and, count, eq, gte, inArray, lt } from "drizzle-orm";
import type { DB } from "@/db";
import { analyticsDaily, orders, products, settings } from "@/db/schema";
import { sendMail } from "@/lib/mail";

// The week's visits by email, every Monday from 07:00 UTC (the 5-minute Cron
// Trigger calls this, so a failed send is retried). Who gets it is the settings
// row "weekly_report": { to }, kept in the database because the repository is
// public. Adding "test": true to it sends one right away.

type Config = { to?: string | string[]; lastSent?: string; test?: boolean };

const KEY = "weekly_report";
const PAID = ["paid", "in_production", "ready", "shipped", "delivered", "refunded"] as const;

/** The seven days before `now`'s day (UTC), as a start (included) and an end (excluded). */
function lastSevenDays(now: Date) {
  const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return { from: new Date(to.getTime() - 7 * 86400000), to };
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

export async function weeklyReport(db: DB, now: Date) {
  const { from, to } = lastSevenDays(now);
  const [rows, names, [paid]] = await Promise.all([
    db
      .select()
      .from(analyticsDaily)
      .where(and(gte(analyticsDaily.day, isoDay(from)), lt(analyticsDaily.day, isoDay(to)))),
    db.select({ slug: products.slug, name: products.name }).from(products),
    db
      .select({ n: count() })
      .from(orders)
      .where(and(inArray(orders.status, [...PAID]), eq(orders.kind, "shop"), gte(orders.paidAt, from), lt(orders.paidAt, to))),
  ]);
  const of = (metric: string) => rows.filter((r) => r.metric === metric);
  const total = (metric: string) => of(metric).reduce((a, r) => a + r.count, 0);
  const grouped = (metric: string, by: "day" | "key") => {
    const sums = new Map<string, number>();
    for (const r of of(metric)) sums.set(r[by], (sums.get(r[by]) ?? 0) + r.count);
    return [...sums];
  };
  const list = (entries: [string, number][]) => (entries.length ? entries.map(([label, n]) => `  ${label}: ${n}`) : ["  Sin datos."]);

  const range = `${shortDay(isoDay(from))} al ${shortDay(isoDay(new Date(to.getTime() - 86400000)))}`;
  const text = [
    `Semana del ${range}`,
    "",
    `Visitas: ${total("visit")}`,
    `Productos vistos: ${total("view")}`,
    `Añadidos al carrito: ${total("add_to_cart")}`,
    `Pagos empezados: ${total("checkout_start")}`,
    `Pedidos pagados: ${paid?.n ?? 0}`,
    "",
    "Visitas por día",
    ...list(grouped("visit", "day").sort(([a], [b]) => a.localeCompare(b)).map(([d, n]) => [shortDay(d), n])),
    "",
    "De dónde vienen",
    ...list(grouped("visit", "key").sort((a, b) => b[1] - a[1]).map(([k, n]) => [k === "direct" ? "Directo" : k, n])),
    "",
    "Productos más vistos",
    ...list(
      grouped("view", "key")
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([slug, n]) => [names.find((p) => p.slug === slug)?.name ?? slug, n]),
    ),
    "",
    "Más detalle: https://nanudi.es/admin/analytics",
  ].join("\n");
  return { subject: `Nanudi: ${total("visit")} visitas del ${range}`, text };
}

/** Sends the report if it's due. Returns whether an email went out. */
export async function sendWeeklyReport(db: DB, now = new Date()) {
  const [row] = await db.select().from(settings).where(eq(settings.key, KEY));
  const { test, ...config } = (row?.value ?? {}) as Config;
  const today = isoDay(now);
  const due = now.getUTCDay() === 1 && now.getUTCHours() >= 7 && config.lastSent !== today;
  if (!config.to || (!test && !due)) return false;
  const sent = await sendMail({ to: config.to, ...(await weeklyReport(db, now)) });
  // A test is tried once; Monday's report until it goes out.
  if (test || sent) {
    const value = due && sent ? { ...config, lastSent: today } : config;
    await db.update(settings).set({ value, updatedAt: now }).where(eq(settings.key, KEY));
  }
  return sent;
}
