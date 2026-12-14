"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { adminUsers, orders } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { CARRIERS, eur, orderNumber, trackingUrl } from "@/lib/admin/format";
import { getStoreSettings } from "@/lib/catalog-server";
import { sendMail } from "@/lib/mail";
import { orderEvent, restock } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";

async function load(id: number) {
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  return order ?? null;
}

const done = (id: number, ok: string): ActionResult => {
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/orders");
  revalidatePath("/admin/production");
  return { ok };
};

async function emailCustomer(order: NonNullable<Awaited<ReturnType<typeof load>>>, subject: { es: string; en: string }, body: { es: string; en: string }) {
  if (!order.email) return false;
  const es = order.locale !== "en";
  const hello = es ? `Hola${order.name ? ` ${order.name.split(" ")[0]}` : ""},` : `Hi${order.name ? ` ${order.name.split(" ")[0]}` : ""},`;
  return sendMail({
    to: order.email,
    subject: `${es ? subject.es : subject.en} · Nanudi ${orderNumber(order.id)}`,
    text: `${hello}\n\n${es ? body.es : body.en}\n\nNanudi`,
  }).catch((e) => {
    console.error("customer email failed", e);
    return false;
  });
}

export async function startProduction(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("production");
  const id = Number(form.get("id"));
  const order = await load(id);
  if (!order || order.status !== "paid") return { error: "Este pedido no está esperando producción." };
  const store = await getStoreSettings();
  const db = await getDb();
  await db
    .update(orders)
    .set({ status: "in_production", productionStage: order.productionStage ?? store.stages[0] ?? null, assigneeId: order.assigneeId ?? admin.id, updatedAt: new Date() })
    .where(eq(orders.id, id));
  await orderEvent(id, "status", "En producción", admin.id);
  return done(id, "Pedido en producción.");
}

export async function markReady(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("production");
  const id = Number(form.get("id"));
  const order = await load(id);
  if (!order || !["paid", "in_production"].includes(order.status)) return { error: "Solo se pueden marcar como listos los pedidos en producción." };
  const db = await getDb();
  await db.update(orders).set({ status: "ready", updatedAt: new Date() }).where(eq(orders.id, id));
  await orderEvent(id, "status", "Listo para enviar", admin.id);
  if (form.get("notify") === "on") {
    const photo = order.finishedPhoto ? `\n\n${order.finishedPhoto.startsWith("http") ? order.finishedPhoto : `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}${order.finishedPhoto}`}` : "";
    const sent = await emailCustomer(
      order,
      { es: "Tu reloj está terminado", en: "Your watch is finished" },
      { es: `Tu reloj ya está terminado y pasa a embalaje. Te enviaremos el número de seguimiento en cuanto salga.${photo}`, en: `Your watch is finished and being packed. We'll send the tracking number as soon as it ships.${photo}` },
    );
    if (sent) await orderEvent(id, "email", "Email «tu reloj está terminado» enviado", admin.id);
  }
  return done(id, "Marcado como listo para enviar.");
}

export async function ship(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("orders");
  const id = Number(form.get("id"));
  const carrier = String(form.get("carrier") ?? "");
  const number = String(form.get("tracking") ?? "").trim();
  const order = await load(id);
  if (!order || !["paid", "in_production", "ready", "shipped"].includes(order.status)) return { error: "Este pedido no se puede enviar." };
  if (!CARRIERS[carrier] || !number) return { error: "Elige la empresa de transporte y escribe el número de seguimiento." };
  if (order.kind === "commission" && order.commissionId) {
    const { commissions } = await import("@/db/schema");
    const db = await getDb();
    const [c] = await db.select().from(commissions).where(eq(commissions.id, order.commissionId));
    if (c && !c.balancePaidAt) return { error: "El encargo aún no tiene el pago final." };
  }
  const db = await getDb();
  await db.update(orders).set({ status: "shipped", carrier, trackingNumber: number, shippedAt: new Date(), updatedAt: new Date() }).where(eq(orders.id, id));
  await orderEvent(id, "shipped", `Enviado con ${CARRIERS[carrier]!.name}: ${number}`, admin.id);
  if (order.commissionId) {
    const { commissions } = await import("@/db/schema");
    await db.update(commissions).set({ status: "shipped", updatedAt: new Date() }).where(eq(commissions.id, order.commissionId));
  }
  const url = trackingUrl(carrier, number);
  const store = await getStoreSettings();
  const sent = await emailCustomer(
    order,
    { es: "Tu pedido va de camino", en: "Your order is on its way" },
    {
      es: `Tu pedido ha salido del taller con ${CARRIERS[carrier]!.name}. Número de seguimiento: ${number}${url ? `\n${url}` : ""}\n\nSi tienes cualquier duda, responde a este email o escríbenos a ${store.email}.`,
      en: `Your order has left the studio with ${CARRIERS[carrier]!.name}. Tracking number: ${number}${url ? `\n${url}` : ""}\n\nIf you have any questions, reply to this email or write to ${store.email}.`,
    },
  );
  if (sent) await orderEvent(id, "email", "Email con el seguimiento enviado al cliente", admin.id);
  return done(id, sent ? "Enviado. El cliente ha recibido el seguimiento." : "Marcado como enviado. (El email no se ha enviado: revisa Ajustes → Sistema o el email del cliente.)");
}

export async function markDelivered(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("orders");
  const id = Number(form.get("id"));
  const order = await load(id);
  if (!order || order.status !== "shipped") return { error: "Solo los pedidos enviados se pueden marcar como entregados." };
  const db = await getDb();
  await db.update(orders).set({ status: "delivered", deliveredAt: new Date(), updatedAt: new Date() }).where(eq(orders.id, id));
  await orderEvent(id, "status", "Entregado", admin.id);
  return done(id, "Marcado como entregado.");
}

export async function setStage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("production");
  const id = Number(form.get("id"));
  const stage = String(form.get("stage") ?? "");
  const store = await getStoreSettings();
  if (!store.stages.includes(stage)) return { error: "Fase no válida." };
  const order = await load(id);
  if (!order) return { error: "Pedido no encontrado." };
  const db = await getDb();
  await db
    .update(orders)
    .set({ productionStage: stage, status: order.status === "paid" ? "in_production" : order.status, updatedAt: new Date() })
    .where(eq(orders.id, id));
  await orderEvent(id, "stage", `Fase: ${stage}`, admin.id);
  return done(id, "Fase actualizada.");
}

export async function assign(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("production");
  const id = Number(form.get("id"));
  const userId = Number(form.get("assignee")) || null;
  const db = await getDb();
  if (userId) {
    const [u] = await db.select().from(adminUsers).where(eq(adminUsers.id, userId));
    if (!u) return { error: "Persona no encontrada." };
  }
  await db.update(orders).set({ assigneeId: userId, updatedAt: new Date() }).where(eq(orders.id, id));
  await orderEvent(id, "assign", userId ? "Asignado" : "Sin asignar", admin.id, { assigneeId: userId });
  return done(id, "Asignación guardada.");
}

export async function saveNotes(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("orders");
  const id = Number(form.get("id"));
  const notes = String(form.get("notes") ?? "").slice(0, 4000);
  const db = await getDb();
  await db.update(orders).set({ notes, updatedAt: new Date() }).where(eq(orders.id, id));
  await orderEvent(id, "note", "Notas internas actualizadas", admin.id);
  return done(id, "Notas guardadas.");
}

/** Refunds through Stripe. Amount in euros; the payment's own currency is used for Stripe. */
export async function refund(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("orders.refund");
  const id = Number(form.get("id"));
  if (form.get("confirm") !== "on") return { error: "Marca la casilla para confirmar el reembolso." };
  const order = await load(id);
  if (!order?.paymentIntentId) return { error: "Este pedido no tiene un pago de Stripe que reembolsar." };
  const left = order.total - order.refunded;
  const amount = Math.round(Number(String(form.get("amount") ?? "").replace(",", ".")) * 100);
  if (!(amount > 0) || amount > left) return { error: `El importe debe estar entre 0,01 € y ${eur(left)}.` };
  const stripe = getStripe();
  if (!stripe) return { error: "Stripe no está configurado." };
  // The charge is in the currency the customer paid; convert from euros.
  const ratio = order.presentmentTotal ? order.presentmentTotal / order.total : 1;
  const stripeAmount = Math.min(Math.round(amount * ratio), order.presentmentTotal ?? order.total);
  const reason = String(form.get("reason") ?? "requested_by_customer");
  try {
    await stripe.refunds.create(
      {
        payment_intent: order.paymentIntentId,
        amount: amount === left ? undefined : stripeAmount,
        reason: reason === "duplicate" || reason === "fraudulent" ? reason : "requested_by_customer",
        metadata: { order: orderNumber(id), by: admin.email },
      },
      { idempotencyKey: `refund-${id}-${order.refunded}-${amount}` },
    );
  } catch (e) {
    return { error: `Stripe ha rechazado el reembolso: ${e instanceof Error ? e.message : String(e)}` };
  }
  const full = amount === left;
  const db = await getDb();
  await db
    .update(orders)
    .set({ refunded: order.refunded + amount, status: full ? "refunded" : order.status, updatedAt: new Date() })
    .where(eq(orders.id, id));
  await orderEvent(id, "refund", `Reembolso de ${eur(amount)}${full ? " (total)" : ""}`, admin.id, { reason });
  if (full && form.get("restock") === "on") {
    await restock(id, "cancel", admin.id);
    await orderEvent(id, "stock", "Piezas devueltas al stock", admin.id);
  }
  await audit(admin.id, "order.refund", { type: "order", id }, { amount, full });
  return done(id, `Reembolso de ${eur(amount)} hecho en Stripe.`);
}

export async function cancelOrder(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("orders.refund");
  const id = Number(form.get("id"));
  if (form.get("confirm") !== "on") return { error: "Marca la casilla para confirmar la cancelación." };
  const order = await load(id);
  if (!order || ["shipped", "delivered", "cancelled", "refunded"].includes(order.status)) return { error: "Este pedido ya no se puede cancelar." };
  if (order.paidAt && order.refunded < order.total) return { error: "Primero reembolsa el importe pagado (sección Reembolso)." };
  const db = await getDb();
  await db.update(orders).set({ status: "cancelled", updatedAt: new Date() }).where(eq(orders.id, id));
  await restock(id, "cancel", admin.id);
  await orderEvent(id, "status", "Cancelado; piezas devueltas al stock", admin.id);
  await audit(admin.id, "order.cancel", { type: "order", id });
  return done(id, "Pedido cancelado.");
}

/** Saves the photo of the finished watch (uploaded from the order or the production board). */
export async function setFinishedPhoto(form: FormData) {
  const admin = await requirePermission("production");
  const id = Number(form.get("id"));
  const url = String(form.get("url") ?? "");
  const { isOurUpload } = await import("@/lib/admin/storage");
  if (!isOurUpload(url)) throw new Error("Unknown file");
  const db = await getDb();
  await db.update(orders).set({ finishedPhoto: url, updatedAt: new Date() }).where(eq(orders.id, id));
  await orderEvent(id, "photo", "Foto del reloj terminado añadida", admin.id, { url });
  revalidatePath(`/admin/orders/${id}`);
  revalidatePath("/admin/production");
}
