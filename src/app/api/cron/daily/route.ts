import { and, eq, inArray, isNotNull, lt, lte } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { adminSessions, loginAttempts, orders, products, rateLimits, settings, stockReservations, webhookEvents } from "@/db/schema";
import { notify } from "@/lib/admin/notify";
import { eur, orderNumber } from "@/lib/admin/format";
import { euDistanceSales } from "@/lib/admin/metrics";
import { syncBuffer } from "@/lib/admin/social-server";
import { jsonError } from "@/lib/http";

// Runs every morning: the Cron Trigger in wrangler.jsonc calls it from custom-worker.ts
// with "Authorization: Bearer <CRON_SECRET>".
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return jsonError("Unauthorized", 401);

  const db = await getDb();
  const now = new Date();
  const report: Record<string, number | string> = {};

  // 1. Holds whose checkout was abandoned and whose expiry event never came.
  const released = await db
    .update(stockReservations)
    .set({ status: "released" })
    .where(and(eq(stockReservations.status, "held"), lt(stockReservations.expiresAt, now)))
    .returning({ id: stockReservations.id });
  report.releasedHolds = released.length;

  // 2. Orders past their build time.
  const late = await db
    .select()
    .from(orders)
    .where(and(inArray(orders.status, ["paid", "in_production"]), lt(orders.dueAt, now)));
  if (late.length) {
    await notify(
      "alert",
      `${late.length} pedido(s) fuera de plazo`,
      late.map((o) => `${orderNumber(o.id)} (${o.name ?? o.email}) · ${o.productionStage ?? "sin empezar"}`).join("\n"),
      "/admin/orders?status=late",
    );
  }
  report.late = late.length;

  // 3. Sold-out limited pieces.
  const low = await db
    .select({ name: products.name, stock: products.stock })
    .from(products)
    .where(and(eq(products.status, "published"), isNotNull(products.stock), lte(products.stock, 0)));
  if (low.length) await notify("alert", `${low.length} producto(s) agotado(s)`, low.map((p) => p.name).join(", "), "/admin/stock");
  report.soldOut = low.length;

  // 4. The €10,000 EU distance-selling threshold: warn once at 70 %, 90 % and 100 %.
  const year = now.getFullYear();
  const eu = await euDistanceSales(year);
  const share = eu.net / eu.threshold;
  const level = share >= 1 ? 100 : share >= 0.9 ? 90 : share >= 0.7 ? 70 : 0;
  const [prev] = await db.select().from(settings).where(eq(settings.key, "eu_threshold_alert"));
  const last = (prev?.value as { year: number; level: number } | undefined) ?? { year, level: 0 };
  if (level > 0 && (last.year !== year || level > last.level)) {
    await notify(
      "alert",
      `Ventas a otros países de la UE: ${level} % del umbral de 10.000 €`,
      `Llevas ${eur(eu.net)} sin IVA este año. ${level === 100 ? "Has superado el umbral: desde ahora se aplica el IVA del país del cliente. Habla con tu gestor para registrarte en la OSS y cambia el registro en Stripe." : "Habla con tu gestor sobre el registro en la OSS antes de superarlo."}`,
      "/admin/finance",
    );
    const value = { year, level };
    await db.insert(settings).values({ key: "eu_threshold_alert", value }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now } });
  }
  report.euShare = `${Math.round(share * 100)}%`;

  // 5. «Redes»: note what went out and top up Buffer's queue.
  try {
    const synced = await syncBuffer(db);
    if (synced) report.socialSent = synced.sent;
    if (synced?.failed) await notify("alert", `${synced.failed} publicación(es) no se han podido programar`, "Mira el motivo en Redes.", "/admin/social");
  } catch (error) {
    console.error("buffer sync failed", error);
  }

  // 6. Housekeeping.
  await db.delete(loginAttempts).where(lt(loginAttempts.createdAt, new Date(Date.now() - 30 * 86400000)));
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, now));
  await db.delete(rateLimits).where(lt(rateLimits.windowStart, new Date(Date.now() - 86400000)));
  await db.delete(webhookEvents).where(and(isNotNull(webhookEvents.processedAt), lt(webhookEvents.receivedAt, new Date(Date.now() - 90 * 86400000))));

  return NextResponse.json({ ok: true, ...report });
}
