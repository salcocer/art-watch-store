import type { Metadata } from "next";
import Link from "next/link";
import { Card, Notice, PageHead } from "@/components/admin/ui";
import { requirePermission } from "@/lib/admin/dal";
import { countryName, currentYear, eur, EU } from "@/lib/admin/format";
import { byCountry, euDistanceSales, monthly, startOfYear } from "@/lib/admin/metrics";
import { getStripe } from "@/lib/stripe";

export const metadata: Metadata = { title: "Finanzas e IVA" };

const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

export default async function FinancePage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  await requirePermission("finance");
  const thisYear = currentYear();
  const year = Number((await searchParams).year) || thisYear;
  const stripe = getStripe();
  const [months, countries, eu, regs] = await Promise.all([
    monthly(year),
    byCountry(startOfYear(year), startOfYear(year + 1)),
    euDistanceSales(year),
    stripe ? stripe.tax.registrations.list({ status: "active", limit: 20 }).catch(() => null) : null,
  ]);
  const total = months.reduce((a, m) => ({ gross: a.gross + m.gross, refunded: a.refunded + m.refunded, tax: a.tax + m.tax, fees: a.fees + m.fees, orders: a.orders + m.orders }), { gross: 0, refunded: 0, tax: 0, fees: 0, orders: 0 });
  const peak = Math.max(1, ...months.map((m) => m.gross - m.refunded));
  const share = eu.net / eu.threshold;
  const oss = regs?.data.some((r) => r.country_options && "es" in r.country_options && (r.country_options.es as { type?: string })?.type === "oss_union");

  return (
    <>
      <PageHead title="Finanzas e IVA" sub="Importes en euros, IVA incluido salvo donde se indica. Los pagos y transferencias detallados están en Stripe.">
        <form className="a-actions">
          <select name="year" defaultValue={year} aria-label="Año">
            {[thisYear, thisYear - 1, thisYear - 2].map((y) => (
              <option key={y}>{y}</option>
            ))}
          </select>
          <button className="a-btn">Ver</button>
        </form>
        <a className="a-btn" href={`/api/admin/export/monthly?year=${year}`}>
          Resumen mensual (CSV)
        </a>
        <a className="a-btn a-btn-primary" href={`/api/admin/export/orders?year=${year}`}>
          Pedidos para el gestor (CSV)
        </a>
      </PageHead>

      <div className="a-stack">
        <div className="a-stats">
          <div className="a-stat">
            <span>Ventas</span>
            <strong>{eur(total.gross)}</strong>
            <small>{total.orders} pedidos</small>
          </div>
          <div className="a-stat">
            <span>Reembolsos</span>
            <strong>{eur(total.refunded)}</strong>
          </div>
          <div className="a-stat">
            <span>IVA repercutido</span>
            <strong>{eur(total.tax)}</strong>
          </div>
          <div className="a-stat">
            <span>Comisiones Stripe</span>
            <strong>{eur(total.fees)}</strong>
          </div>
          <div className="a-stat">
            <span>Neto sin IVA ni comisiones</span>
            <strong>{eur(total.gross - total.refunded - total.tax - total.fees)}</strong>
          </div>
        </div>

        <Card title={`Umbral de ventas a distancia en la UE (${year})`}>
          <p style={{ marginBottom: 10 }}>
            Ventas a consumidores de <strong>otros países de la UE</strong>, sin IVA: <strong>{eur(eu.net)}</strong> de {eur(eu.threshold)} ({Math.round(share * 100)} %).
          </p>
          <div className="a-bar-track" style={{ height: 14 }}>
            <div className={`a-bar-fill${share >= 1 ? " is-over" : share >= 0.7 ? " is-warn" : ""}`} style={{ width: `${Math.min(100, share * 100)}%` }} />
          </div>
          <p className="a-small a-muted" style={{ marginTop: 10 }}>
            Mientras no superes 10.000 € en el año natural, se cobra el IVA español en toda la UE (régimen de pequeño vendedor). Al superarlo, cada venta lleva el IVA del país del cliente,
            normalmente declarado por la ventanilla única (OSS). {oss ? "Ya tienes un registro OSS en Stripe." : "Consulta con tu gestor antes de llegar y cambia el registro en Stripe (Tax → Registrations)."} El panel te avisa al 70 %, 90 % y 100 %.
          </p>
          {share >= 1 && !oss && <Notice tone="error">Has superado el umbral y Stripe sigue cobrando IVA español: actualiza el registro de IVA en Stripe cuanto antes.</Notice>}
        </Card>

        <div className="a-grid a-grid-2">
          <Card title="Por mes (neto de reembolsos)">
            <div className="a-cols">
              {months.map((m) => (
                <div key={m.month} title={`${MONTHS[m.month - 1]}: ${eur(m.gross - m.refunded)}`}>
                  <i style={{ height: `${((m.gross - m.refunded) / peak) * 100}%` }} />
                  {MONTHS[m.month - 1]}
                </div>
              ))}
            </div>
            <table className="a-table" style={{ marginTop: 12 }}>
              <thead>
                <tr>
                  <th>Mes</th>
                  <th className="num">Pedidos</th>
                  <th className="num">Neto</th>
                  <th className="num">IVA</th>
                  <th className="num">Comisiones</th>
                </tr>
              </thead>
              <tbody>
                {months
                  .filter((m) => m.orders)
                  .map((m) => (
                    <tr key={m.month}>
                      <td>{MONTHS[m.month - 1]}</td>
                      <td className="num">{m.orders}</td>
                      <td className="num">{eur(m.gross - m.refunded)}</td>
                      <td className="num">{eur(m.tax)}</td>
                      <td className="num">{eur(m.fees)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </Card>
          <Card title="IVA por país">
            <table className="a-table">
              <thead>
                <tr>
                  <th>País</th>
                  <th className="num">Pedidos</th>
                  <th className="num">Ventas</th>
                  <th className="num">IVA</th>
                </tr>
              </thead>
              <tbody>
                {countries.map((c) => (
                  <tr key={c.country ?? "?"}>
                    <td>
                      {countryName(c.country)} {c.country && !EU.includes(c.country) && <span className="a-small a-muted">(fuera de la UE)</span>}
                    </td>
                    <td className="num">{c.orders}</td>
                    <td className="num">{eur(c.total)}</td>
                    <td className="num">{eur(c.tax)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="a-small a-muted" style={{ marginTop: 10 }}>
              Con precios en moneda local (Adaptive Pricing), el IVA se declara en euros. Para presentar los modelos, usa los informes de Stripe Tax (Dashboard → Tax → Reports).
            </p>
          </Card>
        </div>

        <Card title="Facturas">
          <p>
            Si un cliente o una empresa pide factura, genérala desde Stripe (Dashboard → Facturas) o desde tu programa de contabilidad. Si algún día el panel emitiera facturas, tendría que cumplir
            la normativa Verifactu; mejor dejarlo en manos de Stripe o de tu gestor. <Link href="/admin/orders">Ver pedidos</Link>
          </p>
        </Card>
      </div>
    </>
  );
}
