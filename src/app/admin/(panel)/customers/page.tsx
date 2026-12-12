import { count, desc, ilike, inArray, max, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Empty, Notice, PageHead, Tabs } from "@/components/admin/ui";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { countryName, day, eur } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Clientes" };

const COUNTED = ["paid", "in_production", "ready", "shipped", "delivered", "refunded"] as const;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; seg?: string; erased?: string }> }) {
  await requirePermission("customers");
  const { q = "", seg = "all", erased } = await searchParams;
  const db = await getDb();
  const spent = sql<number>`sum(${orders.total} - ${orders.refunded})::int`;
  let query = db
    .select({ email: orders.email, name: max(orders.name), country: max(orders.country), orders: count(), spent, last: max(orders.paidAt) })
    .from(orders)
    .where(q.trim() ? ilike(orders.email, `%${q.trim()}%`) : inArray(orders.status, [...COUNTED]))
    .groupBy(orders.email)
    .$dynamic();
  if (seg === "repeat") query = query.having(sql`count(*) >= 2`);
  if (seg === "top") query = query.having(sql`sum(${orders.total} - ${orders.refunded}) >= 30000`);
  const rows = (await query.orderBy(seg === "recent" ? desc(max(orders.paidAt)) : desc(spent)).limit(200)).filter((r) => r.email && !r.email.endsWith("@anonimo.invalid"));
  return (
    <>
      <PageHead title="Clientes" sub="Quien ha comprado, cuánto y cuándo. Cada cliente se identifica por su email." />
      {erased && <Notice tone="ok">Datos personales borrados. Los importes de sus pedidos se conservan para Hacienda, sin nombre ni dirección.</Notice>}
      <Tabs
        current={seg}
        tabs={[
          { key: "all", label: "Todos", href: "/admin/customers" },
          { key: "repeat", label: "Repiten", href: "/admin/customers?seg=repeat" },
          { key: "top", label: "Más de 300 €", href: "/admin/customers?seg=top" },
          { key: "recent", label: "Recientes", href: "/admin/customers?seg=recent" },
        ]}
      />
      <form className="a-filters">
        <input name="q" defaultValue={q} placeholder="Buscar por email" />
        <button className="a-btn">Buscar</button>
      </form>
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>No hay clientes aquí.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <thead>
              <tr>
                <th>Cliente</th>
                <th>País</th>
                <th className="num">Pedidos</th>
                <th className="num">Gastado</th>
                <th>Último pedido</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.email}>
                  <td>
                    <Link className="a-row-link" href={`/admin/customers/${encodeURIComponent(r.email!)}`}>
                      {r.name ?? r.email}
                    </Link>
                    <div className="a-small a-muted">{r.email}</div>
                  </td>
                  <td>{countryName(r.country)}</td>
                  <td className="num">{r.orders}</td>
                  <td className="num">{eur(r.spent)}</td>
                  <td>{day(r.last)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
