"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { orderItems, orders, returns } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { eur, orderNumber } from "@/lib/admin/format";
import { orderEvent, restock } from "@/lib/orders";
import { getStripe } from "@/lib/stripe";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function createReturn(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("orders");
  const orderId = Number(t(form, "order"));
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) return { error: "Pedido no encontrado." };
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, orderId));
  const picked = items.flatMap((i) => {
    const q = Math.round(Number(t(form, `qty_${i.id}`)) || 0);
    return q > 0 ? [{ orderItemId: i.id, quantity: Math.min(q, i.quantity) }] : [];
  });
  if (!picked.length) return { error: "Elige qué se devuelve." };
  const [r] = await db.insert(returns).values({ orderId, items: picked, reason: t(form, "reason") || null }).returning();
  await orderEvent(orderId, "return", `Devolución registrada (${picked.reduce((n, p) => n + p.quantity, 0)} artículos)`, admin.id);
  redirect(`/admin/returns/${r!.id}`);
}

export async function updateReturn(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("orders");
  const id = Number(t(form, "id"));
  const op = t(form, "op");
  const db = await getDb();
  const [r] = await db.select().from(returns).where(eq(returns.id, id));
  if (!r) return { error: "Devolución no encontrada." };
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, r.orderId));
  const now = new Date();
  const note = t(form, "note") || r.note;

  if (op === "approve" && r.status === "requested") {
    await db.update(returns).set({ status: "approved", note, updatedAt: now }).where(eq(returns.id, id));
    await orderEvent(r.orderId, "return", "Devolución aprobada", admin.id);
  } else if (op === "reject" && ["requested", "approved"].includes(r.status)) {
    await db.update(returns).set({ status: "rejected", note, updatedAt: now }).where(eq(returns.id, id));
    await orderEvent(r.orderId, "return", `Devolución rechazada${note ? `: ${note}` : ""}`, admin.id);
  } else if (op === "receive" && r.status === "approved") {
    const restockIt = form.get("restock") === "on";
    if (restockIt) {
      const back = r.items.flatMap((ri) => {
        const it = items.find((i) => i.id === ri.orderItemId);
        return it?.productSlug ? [{ productSlug: it.productSlug, quantity: ri.quantity }] : [];
      });
      await restock(r.orderId, "return", admin.id, back);
    }
    await db.update(returns).set({ status: "received", restocked: restockIt, note, updatedAt: now }).where(eq(returns.id, id));
    await orderEvent(r.orderId, "return", `Devolución recibida${restockIt ? "; piezas de vuelta al stock" : ""}`, admin.id);
  } else if (op === "refund" && ["approved", "received"].includes(r.status)) {
    await requirePermission("orders.refund");
    if (form.get("confirm") !== "on") return { error: "Marca la casilla para confirmar el reembolso." };
    const [order] = await db.select().from(orders).where(eq(orders.id, r.orderId));
    if (!order?.paymentIntentId) return { error: "El pedido no tiene un pago de Stripe." };
    const amount = Math.round(Number(t(form, "amount").replace(",", ".")) * 100);
    const left = order.total - order.refunded;
    if (!(amount > 0) || amount > left) return { error: `El importe debe estar entre 0,01 € y ${eur(left)}.` };
    const stripe = getStripe();
    if (!stripe) return { error: "Stripe no está configurado." };
    const ratio = order.presentmentTotal ? order.presentmentTotal / order.total : 1;
    try {
      const refund = await stripe.refunds.create(
        { payment_intent: order.paymentIntentId, amount: amount === left ? undefined : Math.round(amount * ratio), reason: "requested_by_customer", metadata: { order: orderNumber(order.id), return: String(id) } },
        { idempotencyKey: `return-${id}-${amount}` },
      );
      await db.update(returns).set({ status: "refunded", refundAmount: amount, stripeRefundId: refund.id, note, updatedAt: now }).where(eq(returns.id, id));
    } catch (e) {
      return { error: `Stripe ha rechazado el reembolso: ${e instanceof Error ? e.message : String(e)}` };
    }
    const full = amount === left;
    await db.update(orders).set({ refunded: order.refunded + amount, status: full ? "refunded" : order.status, updatedAt: now }).where(eq(orders.id, order.id));
    await orderEvent(order.id, "refund", `Reembolso por devolución: ${eur(amount)}`, admin.id);
    await audit(admin.id, "return.refund", { type: "return", id }, { amount });
  } else return { error: "Esta acción no se puede hacer en el estado actual." };

  revalidatePath(`/admin/returns/${id}`);
  revalidatePath("/admin/returns");
  revalidatePath(`/admin/orders/${r.orderId}`);
  return { ok: "Hecho." };
}
