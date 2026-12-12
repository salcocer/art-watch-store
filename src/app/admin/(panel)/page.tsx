import { and, asc, count, eq, inArray, isNotNull, lt, lte } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { commissions, messages, orders, products } from "@/db/schema";
import { can, requireAdmin } from "@/lib/admin/dal";
import { countryName, daysLeft, eur, fromNow, orderNumber, ORDER_STATUS } from "@/lib/admin/format";
import { bestSellers, byCountry, checkoutConversion, euDistanceSales, lastWebhook, revenue, since, startOfDay, startOfYear } from "@/lib/admin/metrics";
import { getHomepage, getStoreSettings } from "@/lib/catalog-server";

export const metadata: Metadata = { title: "Inicio" };

export default async function DashboardPage() {
  const admin = await requireAdmin();
  const db = await getDb();
  const store = await getStoreSettings();
  const n = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const now = fromNow();
  const soon = fromNow(2);

  const [toPaint, inProduction, late, dueSoon, toShip, newCommissions, quoted, unread] = await Promise.all([
    n(db.select({ n: count() }).from(orders).where(eq(orders.status, "paid"))),
    n(db.select({ n: count() }).from(orders).where(eq(orders.status, "in_production"))),
    n(db.select({ n: count() }).from(orders).where(and(inArray(orders.status, ["paid", "in_production"]), lt(orders.dueAt, now)))),
    n(db.select({ n: count() }).from(orders).where(and(inArray(orders.status, ["paid", "in_production"]), lte(orders.dueAt, soon)))),
    n(db.select({ n: count() }).from(orders).where(eq(orders.status, "ready"))),
    n(db.select({ n: count() }).from(commissions).where(eq(commissions.status, "new"))),
    n(db.select({ n: count() }).from(commissions).where(inArray(commissions.status, ["quoted", "sketch_sent"]))),
    n(db.select({ n: count() }).from(messages).where(and(eq(messages.status, "new"), eq(messages.spam, false)))),
  ]);

  const home = await getHomepage();
  const [lowStock, soldOutFeatured, urgent] = await Promise.all([
    db
      .select()
      .from(products)
      .where(and(eq(products.status, "published"), isNotNull(products.stock), lte(products.stock, store.lowStock)))
      .orderBy(asc(products.stock)),
    db
      .select({ slug: products.slug, name: products.name })
      .from(products)
      .where(and(inArray(products.slug, [home.featured, ...home.favorites]), eq(products.stock, 0))),
    db
      .select()
      .from(orders)
      .where(inArray(orders.status, ["paid", "in_production"]))
      .orderBy(asc(orders.dueAt))
      .limit(6),
  ]);

  const showMoney = can(admin.role, "finance");
  const [today, week, month, year, best, countries, conv, eu, hook] = showMoney
    ? await Promise.all([
        revenue(startOfDay()),
        revenue(since(7)),
        revenue(since(30)),
        revenue(startOfYear()),
        bestSellers(since(30), 6),
        byCountry(since(30)),
        checkoutConversion(since(30)),
        euDistanceSales(),
        lastWebhook(),
      ])
    : [];

  const todo = [
    { href: "/admin/production", label: "Para pintar", n: toPaint, urgent: late > 0, show: can(admin.role, "production") },
    { href: "/admin/orders?status=late", label: "Con retraso", n: late, urgent: true, show: can(admin.role, "orders") },
    { href: "/admin/orders?status=ready", label: "Para enviar", n: toShip, urgent: false, show: can(admin.role, "orders") },
    { href: "/admin/commissions?status=new", label: "Encargos por responder", n: newCommissions, urgent: false, show: can(admin.role, "commissions") },
    { href: "/admin/inbox", label: "Mensajes sin leer", n: unread, urgent: false, show: can(admin.role, "inbox") },
    { href: "/admin/stock", label: "Poco stock", n: lowStock.length, urgent: lowStock.some((p) => p.stock === 0), show: can(admin.role, "stock") },
  ].filter((t) => t.show);

  return (
    <div className="a-stack">
      <PageHead title={`Hola, ${admin.name.split(" ")[0]}`} sub="Esto es lo que toca hoy." />

      <div className="a-todo">
        {todo.map((t) => (
          <Link key={t.label} href={t.href} className={t.n === 0 ? "is-empty" : t.urgent ? "is-urgent" : undefined}>
            {t.label}
            <strong>{t.n}</strong>
          </Link>
        ))}
      </div>

      {soldOutFeatured.length > 0 && (
        <p className="a-note">
          Agotado pero destacado en la portada: {soldOutFeatured.map((p) => p.name).join(", ")}.{" "}
          {can(admin.role, "marketing") && <Link href="/admin/marketing/homepage">Cambiar la portada</Link>}
        </p>
      )}
      {hook && hook.failed > 0 && (
        <p className="a-note a-note-error">
          Hay {hook.failed} avisos de Stripe que no se han podido procesar. <Link href="/admin/settings/system">Ver el estado del sistema</Link>
        </p>
      )}

      {showMoney && today && week && month && year && (
        <div className="a-stats">
          <Stat label="Hoy" value={eur(today.net)} sub={`${today.orders} pedidos`} />
          <Stat label="7 días" value={eur(week.net)} sub={`${week.orders} pedidos`} />
          <Stat label="30 días" value={eur(month.net)} sub={`ticket medio ${eur(month.aov)}`} />
          <Stat label={`Año ${now.getFullYear()}`} value={eur(year.net)} sub={`IVA ${eur(year.tax)}`} />
          {conv && <Stat label="Conversión del pago (30 d)" value={`${Math.round(conv.rate * 100)} %`} sub={`${conv.completed} de ${conv.started} pagos iniciados`} />}
          {eu && (
            <Link href="/admin/finance" className={`a-stat${eu.net > eu.threshold * 0.7 ? " a-stat-alert" : ""}`}>
              <span>Ventas UE fuera de España</span>
              <strong>{Math.round((eu.net / eu.threshold) * 100)} %</strong>
              <small>
                {eur(eu.net)} de {eur(eu.threshold)}
              </small>
            </Link>
          )}
        </div>
      )}

      <div className="a-grid a-grid-2">
        {can(admin.role, "orders") && (
          <Card title="Próximos en producción" action={<Link href="/admin/production">Ver tablero</Link>}>
            {urgent.length === 0 ? (
              <Empty>No hay relojes pendientes. {inProduction === 0 && "Taller al día."}</Empty>
            ) : (
              <table className="a-table">
                <tbody>
                  {urgent.map((o) => {
                    const left = daysLeft(o.dueAt);
                    return (
                      <tr key={o.id}>
                        <td>
                          <Link className="a-row-link" href={`/admin/orders/${o.id}`}>
                            {orderNumber(o.id)}
                          </Link>
                        </td>
                        <td>{o.name}</td>
                        <td>{o.productionStage ?? ORDER_STATUS[o.status].label}</td>
                        <td className="num">
                          {left === null ? "—" : left < 0 ? <span className="a-badge a-badge-red">{-left} d tarde</span> : left <= 2 ? <span className="a-badge a-badge-amber">{left} d</span> : `${left} d`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
            {dueSoon > urgent.length && <p className="a-small a-muted">y {dueSoon - urgent.length} más que vencen pronto.</p>}
          </Card>
        )}

        {can(admin.role, "stock") && (
          <Card title="Poco stock" action={<Link href="/admin/stock">Stock</Link>}>
            {lowStock.length === 0 ? (
              <Empty>Todo el stock limitado está por encima de {store.lowStock}.</Empty>
            ) : (
              <table className="a-table">
                <tbody>
                  {lowStock.map((p) => (
                    <tr key={p.id}>
                      <td>{p.name}</td>
                      <td className="num">{p.stock === 0 ? <span className="a-badge a-badge-red">Agotado</span> : `${p.stock} ud.`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        )}

        {best && (
          <Card title="Más vendidos (30 días)">
            {best.length === 0 ? (
              <Empty>Aún no hay ventas este mes.</Empty>
            ) : (
              <table className="a-table">
                <tbody>
                  {best.map((b) => (
                    <tr key={`${b.slug}-${b.name}`}>
                      <td>{b.name}</td>
                      <td className="num">{b.qty} ud.</td>
                      <td className="num">{eur(b.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        )}

        {countries && (
          <Card title="Ventas por país (30 días)">
            {countries.length === 0 ? (
              <Empty>Aún no hay ventas este mes.</Empty>
            ) : (
              <table className="a-table">
                <tbody>
                  {countries.map((c) => (
                    <tr key={c.country ?? "?"}>
                      <td>{countryName(c.country)}</td>
                      <td className="num">{c.orders}</td>
                      <td className="num">{eur(c.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        )}

        {quoted > 0 && can(admin.role, "commissions") && (
          <Card title="Encargos esperando al cliente">
            <p>
              {quoted} encargos tienen un presupuesto o un boceto pendiente de respuesta. <Link href="/admin/commissions">Ver encargos</Link>
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="a-stat">
      <span>{label}</span>
      <strong>{value}</strong>
      {sub && <small>{sub}</small>}
    </div>
  );
}

