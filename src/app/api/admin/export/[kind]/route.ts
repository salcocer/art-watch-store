import { and, asc, eq, gte, inArray, lt } from "drizzle-orm";
import { getDb } from "@/db";
import { commissions, messages, orderItems, orders, subscribers } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { can, getAdmin, type Permission } from "@/lib/admin/dal";
import { orderNumber } from "@/lib/admin/format";
import { monthly, startOfYear } from "@/lib/admin/metrics";
import { jsonError } from "@/lib/http";

// CSV downloads: newsletter list, orders and monthly totals for the accountant,
// and everything held about one customer (data access requests).

const NEEDS: Record<string, Permission> = { subscribers: "marketing", orders: "finance", monthly: "finance", customer: "customers" };

function csv(rows: (string | number | null | undefined)[][]) {
  const cell = (v: string | number | null | undefined) => {
    const s = v == null ? "" : String(v);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM so Excel opens accents correctly.
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\n");
}

const money = (c: number | null | undefined) => ((c ?? 0) / 100).toFixed(2);

export async function GET(request: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const admin = await getAdmin();
  if (!admin) return jsonError("Sign in", 401);
  if (!NEEDS[kind] || !can(admin.role, NEEDS[kind])) return jsonError("Not allowed", 403);
  const url = new URL(request.url);
  const year = Number(url.searchParams.get("year")) || new Date().getFullYear();
  const db = await getDb();
  let rows: (string | number | null | undefined)[][] = [];
  let name = kind;

  if (kind === "subscribers") {
    const list = await db.select().from(subscribers).orderBy(asc(subscribers.consentAt));
    rows = [["email", "idioma", "origen", "consentimiento", "baja"], ...list.map((s) => [s.email, s.locale, s.source, s.consentAt.toISOString(), s.unsubscribedAt?.toISOString()])];
  } else if (kind === "orders") {
    const list = await db
      .select()
      .from(orders)
      .where(and(gte(orders.createdAt, startOfYear(year)), lt(orders.createdAt, startOfYear(year + 1))))
      .orderBy(asc(orders.createdAt));
    rows = [
      ["pedido", "fecha_pago", "estado", "cliente", "email", "pais", "subtotal", "iva", "envio", "descuento", "total", "reembolsado", "comision_stripe", "moneda_cliente", "pago_stripe"],
      ...list.map((o) => [orderNumber(o.id), o.paidAt?.toISOString(), o.status, o.name, o.email, o.country, money(o.subtotal), money(o.tax), money(o.shippingAmount), money(o.discount), money(o.total), money(o.refunded), o.fee != null ? money(o.fee) : "", o.presentmentCurrency ?? "eur", o.paymentIntentId]),
    ];
    name = `pedidos-${year}`;
  } else if (kind === "monthly") {
    const m = await monthly(year);
    rows = [["mes", "pedidos", "bruto", "reembolsos", "neto", "iva", "comisiones_stripe"], ...m.map((r) => [`${year}-${String(r.month).padStart(2, "0")}`, r.orders, money(r.gross), money(r.refunded), money(r.gross - r.refunded), money(r.tax), money(r.fees)])];
    name = `resumen-${year}`;
  } else if (kind === "customer") {
    const email = (url.searchParams.get("email") ?? "").toLowerCase();
    if (!email) return jsonError("email required", 400);
    const [os, ms, cs, ss] = await Promise.all([
      db.select().from(orders).where(eq(orders.email, email)),
      db.select().from(messages).where(eq(messages.email, email)),
      db.select().from(commissions).where(eq(commissions.email, email)),
      db.select().from(subscribers).where(eq(subscribers.email, email)),
    ]);
    const items = os.length ? await db.select().from(orderItems).where(inArray(orderItems.orderId, os.map((o) => o.id))) : [];
    rows = [
      ["tipo", "fecha", "detalle"],
      ...os.map((o) => ["pedido", o.createdAt.toISOString(), `${orderNumber(o.id)} · ${money(o.total)} € · ${o.status} · ${o.name ?? ""} · ${o.phone ?? ""} · ${JSON.stringify(o.shippingAddress ?? {})} · ${items.filter((i) => i.orderId === o.id).map((i) => `${i.quantity}x ${i.name}`).join("; ")}`]),
      ...ms.map((m) => ["mensaje", m.createdAt.toISOString(), m.body]),
      ...cs.map((c) => ["encargo", c.createdAt.toISOString(), `#${c.id} · ${c.brief}`]),
      ...ss.map((s) => ["newsletter", s.consentAt.toISOString(), s.unsubscribedAt ? `baja ${s.unsubscribedAt.toISOString()}` : "suscrito"]),
    ];
    name = `datos-${email.replace(/[^a-z0-9]+/g, "-")}`;
    await audit(admin.id, "customer.export", { type: "customer", id: email });
  }
  return new Response(csv(rows), {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"`, "Cache-Control": "no-store" },
  });
}
