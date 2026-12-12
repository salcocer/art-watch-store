import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHead, Tabs } from "@/components/admin/ui";
import { getDb } from "@/db";
import { analyticsDaily, orderItems, orders, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { fromNow } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Analítica" };

const COUNTED = ["paid", "in_production", "ready", "shipped", "delivered", "refunded"] as const;

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ days?: string }> }) {
  await requirePermission("analytics");
  const days = [7, 30, 90].includes(Number((await searchParams).days)) ? Number((await searchParams).days) : 30;
  const from = fromNow(-days);
  const fromDay = from.toISOString().slice(0, 10);
  const db = await getDb();
  const [metrics, perDay, sold, names] = await Promise.all([
    db
      .select({ metric: analyticsDaily.metric, key: analyticsDaily.key, n: sql<number>`sum(${analyticsDaily.count})::int` })
      .from(analyticsDaily)
      .where(gte(analyticsDaily.day, fromDay))
      .groupBy(analyticsDaily.metric, analyticsDaily.key),
    db
      .select({ day: analyticsDaily.day, n: sql<number>`sum(${analyticsDaily.count})::int` })
      .from(analyticsDaily)
      .where(and(gte(analyticsDaily.day, fromDay), eq(analyticsDaily.metric, "visit")))
      .groupBy(analyticsDaily.day)
      .orderBy(asc(analyticsDaily.day)),
    db
      .select({ slug: orderItems.productSlug, qty: sql<number>`sum(${orderItems.quantity})::int`, orders: sql<number>`count(distinct ${orders.id})::int` })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(inArray(orders.status, [...COUNTED]), gte(orders.paidAt, from)))
      .groupBy(orderItems.productSlug),
    db.select({ slug: products.slug, name: products.name }).from(products),
  ]);
  const total = (m: string) => metrics.filter((r) => r.metric === m).reduce((a, r) => a + r.n, 0);
  const [paid] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(orders)
    .where(and(inArray(orders.status, [...COUNTED]), gte(orders.paidAt, from), eq(orders.kind, "shop")));
  const funnel = [
    { label: "Visitas", n: total("visit") },
    { label: "Vieron un producto", n: total("view") },
    { label: "Añadieron al carrito", n: total("add_to_cart") },
    { label: "Empezaron a pagar", n: total("checkout_start") },
    { label: "Pagaron", n: paid?.n ?? 0 },
  ];
  const top = Math.max(1, funnel[0]!.n, ...funnel.map((f) => f.n));
  const peak = Math.max(1, ...perDay.map((d) => d.n));
  const productRows = names
    .map((p) => {
      const views = metrics.find((m) => m.metric === "view" && m.key === p.slug)?.n ?? 0;
      const adds = metrics.find((m) => m.metric === "add_to_cart" && m.key === p.slug)?.n ?? 0;
      const s = sold.find((x) => x.slug === p.slug)?.qty ?? 0;
      return { ...p, views, adds, sold: s };
    })
    .filter((p) => p.views || p.adds || p.sold)
    .sort((a, b) => b.views - a.views);
  const sources = metrics.filter((m) => m.metric === "visit").sort((a, b) => b.n - a.n);
  const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)} %` : "—");

  return (
    <>
      <PageHead title="Analítica" sub="Recuentos anónimos: sin cookies ni datos personales. Las ventas salen de los pedidos." />
      <Tabs
        current={String(days)}
        tabs={[7, 30, 90].map((d) => ({ key: String(d), label: `${d} días`, href: `/admin/analytics?days=${d}` }))}
      />
      <div className="a-stack">
        <div className="a-grid a-grid-2">
          <Card title="Embudo">
            <div className="a-bars">
              {funnel.map((f, i) => (
                <div key={f.label} className="a-bar">
                  <span>{f.label}</span>
                  <div className="a-bar-track">
                    <div className="a-bar-fill" style={{ width: `${(f.n / top) * 100}%` }} />
                  </div>
                  <span className="num">
                    {f.n} {i > 0 && <span className="a-muted">({pct(f.n, funnel[i - 1]!.n)})</span>}
                  </span>
                </div>
              ))}
            </div>
            <p className="a-small a-muted" style={{ marginTop: 10 }}>
              Una caída grande entre «Empezaron a pagar» y «Pagaron» apunta a la página de pago; antes, a precios o fichas de producto.
            </p>
          </Card>
          <Card title="Visitas por día">
            {perDay.length === 0 ? (
              <Empty>Sin visitas registradas todavía.</Empty>
            ) : (
              <div className="a-cols">
                {perDay.map((d) => (
                  <div key={d.day} title={`${d.day}: ${d.n}`}>
                    <i style={{ height: `${(d.n / peak) * 100}%` }} />
                    {d.day.slice(8)}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
        <div className="a-grid a-grid-side">
          <Card title="Productos">
            {productRows.length === 0 ? (
              <Empty>Aún no hay datos.</Empty>
            ) : (
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Producto</th>
                    <th className="num">Vistas</th>
                    <th className="num">Al carrito</th>
                    <th className="num">Vendidos</th>
                    <th className="num">Carrito / vista</th>
                  </tr>
                </thead>
                <tbody>
                  {productRows.map((p) => (
                    <tr key={p.slug}>
                      <td>
                        <Link href={`/admin/products/${p.slug}`}>{p.name}</Link>
                      </td>
                      <td className="num">{p.views}</td>
                      <td className="num">{p.adds}</td>
                      <td className="num">{p.sold}</td>
                      <td className="num">{pct(p.adds, p.views)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          <Card title="De dónde vienen">
            {sources.length === 0 ? (
              <Empty>Sin datos.</Empty>
            ) : (
              <table className="a-table">
                <tbody>
                  {sources.map((s) => (
                    <tr key={s.key}>
                      <td>{s.key === "direct" ? "Directo" : s.key}</td>
                      <td className="num">{s.n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <p className="a-small a-muted" style={{ marginTop: 8 }}>
              Añade ?utm_source=instagram (o tiktok, newsletter…) a los enlaces que publiques para distinguirlos.
            </p>
          </Card>
        </div>
      </div>
    </>
  );
}
