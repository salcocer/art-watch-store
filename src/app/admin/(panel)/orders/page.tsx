import { and, desc, eq, ilike, inArray, lt, or, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead, Tabs, Thumb } from "@/components/admin/ui";
import { getDb } from "@/db";
import { orderItems, orders, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { countryName, daysLeft, day, eur, orderNumber, ORDER_STATUS } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Pedidos" };

const TABS = [
  { key: "all", label: "Todos" },
  { key: "paid", label: "Para pintar" },
  { key: "in_production", label: "En producción" },
  { key: "ready", label: "Para enviar" },
  { key: "shipped", label: "Enviados" },
  { key: "late", label: "Con retraso" },
  { key: "issues", label: "Incidencias" },
  { key: "closed", label: "Cerrados" },
];

type Props = { searchParams: Promise<{ status?: string; q?: string; page?: string }> };

export default async function OrdersPage({ searchParams }: Props) {
  await requirePermission("orders");
  const { status = "all", q = "", page = "1" } = await searchParams;
  const db = await getDb();
  const where: SQL[] = [];
  if (status === "late") where.push(inArray(orders.status, ["paid", "in_production"]), lt(orders.dueAt, new Date()));
  else if (status === "issues") where.push(or(inArray(orders.status, ["payment_failed", "awaiting_payment"]), eq(orders.oversold, true))!);
  else if (status === "closed") where.push(inArray(orders.status, ["delivered", "cancelled", "refunded"]));
  else if (status !== "all") where.push(eq(orders.status, status as never));
  const term = q.trim();
  if (term) {
    const num = Number(term.replace("#", ""));
    where.push(
      or(ilike(orders.email, `%${term}%`), ilike(orders.name, `%${term}%`), ...(Number.isInteger(num) && num > 1000 ? [eq(orders.id, num - 1000)] : []))!,
    );
  }
  const perPage = 50;
  const offset = (Math.max(1, Number(page)) - 1) * perPage;
  const rows = await db
    .select()
    .from(orders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(orders.createdAt))
    .limit(perPage + 1)
    .offset(offset);
  const more = rows.length > perPage;
  const list = rows.slice(0, perPage);
  const items = list.length
    ? await db
        .select({ orderId: orderItems.orderId, name: orderItems.name, qty: orderItems.quantity, photos: products.photos })
        .from(orderItems)
        .leftJoin(products, eq(products.slug, orderItems.productSlug))
        .where(inArray(orderItems.orderId, list.map((o) => o.id)))
    : [];

  const qs = (patch: Record<string, string>) => {
    const p = new URLSearchParams({ status, ...(term ? { q: term } : {}), ...patch });
    return `/admin/orders?${p}`;
  };

  return (
    <>
      <PageHead title="Pedidos" sub="Cada pedido de la tienda y de los encargos, con su estado y su historia." />
      <Tabs tabs={TABS.map((t) => ({ ...t, href: `/admin/orders?status=${t.key}` }))} current={status} />
      <form className="a-filters">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={term} placeholder="Número, nombre o email" aria-label="Buscar" />
        <button className="a-btn">Buscar</button>
      </form>
      {list.length === 0 ? (
        <div className="a-card">
          <Empty>No hay pedidos aquí.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <thead>
              <tr>
                <th>Pedido</th>
                <th>Fecha</th>
                <th>Cliente</th>
                <th>Artículos</th>
                <th>País</th>
                <th className="num">Total</th>
                <th>Estado</th>
                <th>Plazo</th>
              </tr>
            </thead>
            <tbody>
              {list.map((o) => {
                const its = items.filter((i) => i.orderId === o.id);
                const left = ["paid", "in_production"].includes(o.status) ? daysLeft(o.dueAt) : null;
                return (
                  <tr key={o.id}>
                    <td>
                      <Link className="a-row-link" href={`/admin/orders/${o.id}`}>
                        {orderNumber(o.id)}
                      </Link>
                      {o.kind === "commission" && (
                        <>
                          {" "}
                          <Badge tone="navy">Encargo</Badge>
                        </>
                      )}
                      {o.giftNote && (
                        <>
                          {" "}
                          <Badge tone="amber">Regalo</Badge>
                        </>
                      )}
                    </td>
                    <td>{day(o.createdAt)}</td>
                    <td>
                      {o.name ?? "—"}
                      <div className="a-small a-muted">{o.email}</div>
                    </td>
                    <td className="a-wrap">
                      <div className="a-thumbs">
                        {its.slice(0, 3).map((i, n) => (
                          <Thumb key={n} src={i.photos?.[0]?.url} alt={i.name} />
                        ))}
                      </div>
                      <span className="a-small a-muted">{its.map((i) => `${i.qty} × ${i.name}`).join(", ")}</span>
                    </td>
                    <td>{countryName(o.country)}</td>
                    <td className="num">
                      {eur(o.total)}
                      {o.refunded > 0 && <div className="a-small a-muted">−{eur(o.refunded)}</div>}
                    </td>
                    <td>
                      <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                      {o.oversold && (
                        <>
                          {" "}
                          <Badge tone="red">Sin stock</Badge>
                        </>
                      )}
                    </td>
                    <td>{left === null ? "—" : left < 0 ? <Badge tone="red">{-left} d tarde</Badge> : left <= 2 ? <Badge tone="amber">{left} d</Badge> : `${left} d`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <div className="a-actions" style={{ marginTop: 12 }}>
        {Number(page) > 1 && (
          <Link className="a-btn" href={qs({ page: String(Number(page) - 1) })}>
            ← Anteriores
          </Link>
        )}
        {more && (
          <Link className="a-btn" href={qs({ page: String(Number(page) + 1) })}>
            Siguientes →
          </Link>
        )}
      </div>
    </>
  );
}

