import type { Metadata } from "next";
import type Stripe from "stripe";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, Empty, Notice, PageHead } from "@/components/admin/ui";
import { requirePermission } from "@/lib/admin/dal";
import { day, eur } from "@/lib/admin/format";
import { getStripe } from "@/lib/stripe";
import { createPromo, togglePromo } from "./actions";
import { MarketingTabs } from "./tabs";

export const metadata: Metadata = { title: "Marketing" };

export default async function PromosPage() {
  await requirePermission("marketing");
  const stripe = getStripe();
  const codes = stripe ? await stripe.promotionCodes.list({ limit: 50, expand: ["data.promotion.coupon"] }).catch(() => null) : null;
  const coupon = (p: Stripe.PromotionCode) => (typeof p.promotion.coupon === "object" ? p.promotion.coupon : null);

  return (
    <>
      <PageHead title="Marketing" sub="Los códigos se guardan en Stripe y los clientes los escriben en el pago." />
      <MarketingTabs current="promos" />
      <div className="a-grid a-grid-side">
        <div className="a-stack">
          {!codes ? (
            <Notice tone="error">No se han podido cargar los códigos de Stripe.</Notice>
          ) : codes.data.length === 0 ? (
            <div className="a-card">
              <Empty>Aún no hay códigos. La web promete un 10 % a quien se suscribe a la newsletter: créalo aquí.</Empty>
            </div>
          ) : (
            <div className="a-table-wrap">
              <table className="a-table">
                <thead>
                  <tr>
                    <th>Código</th>
                    <th>Descuento</th>
                    <th className="num">Usos</th>
                    <th>Caduca</th>
                    <th>Estado</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {codes.data.map((p) => {
                    const c = coupon(p);
                    return (
                      <tr key={p.id}>
                        <td>
                          <strong>{p.code}</strong>
                          {p.restrictions.first_time_transaction && <div className="a-small a-muted">Solo primera compra</div>}
                          {p.restrictions.minimum_amount ? <div className="a-small a-muted">Mínimo {eur(p.restrictions.minimum_amount)}</div> : null}
                        </td>
                        <td>{c ? (c.percent_off ? `${c.percent_off} %` : eur(c.amount_off, c.currency ?? "eur")) : "—"}</td>
                        <td className="num">
                          {p.times_redeemed}
                          {p.max_redemptions ? ` / ${p.max_redemptions}` : ""}
                        </td>
                        <td>{p.expires_at ? day(new Date(p.expires_at * 1000)) : "Nunca"}</td>
                        <td>{p.active ? <Badge tone="green">Activo</Badge> : <Badge>Desactivado</Badge>}</td>
                        <td>
                          <form action={togglePromo}>
                            <input type="hidden" name="id" value={p.id} />
                            <input type="hidden" name="active" value={p.active ? "0" : "1"} />
                            <button className="a-btn a-btn-sm">{p.active ? "Desactivar" : "Activar"}</button>
                          </form>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <Card title="Nuevo código">
          <ActionForm action={createPromo} submit="Crear código" resetOnSuccess>
            <label className="a-field">
              <span>Código</span>
              <input name="code" placeholder="BIENVENIDA10" required style={{ textTransform: "uppercase" }} />
            </label>
            <div className="a-form-row">
              <select name="kind" defaultValue="percent" aria-label="Tipo">
                <option value="percent">Porcentaje (%)</option>
                <option value="amount">Importe (€)</option>
              </select>
              <input name="value" inputMode="decimal" placeholder="10" required aria-label="Descuento" />
            </div>
            <div className="a-form-row">
              <label className="a-field">
                <span>Usos máximos</span>
                <input name="max" type="number" min={1} placeholder="Sin límite" />
              </label>
              <label className="a-field">
                <span>Compra mínima (€)</span>
                <input name="min" inputMode="decimal" placeholder="0" />
              </label>
            </div>
            <label className="a-field">
              <span>Caduca el</span>
              <input name="expires" type="date" />
            </label>
            <label className="a-check">
              <input type="checkbox" name="firstTime" /> Solo para la primera compra
            </label>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
