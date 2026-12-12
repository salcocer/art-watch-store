import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { orderItems, orders, returns } from "@/db/schema";
import { can, requirePermission } from "@/lib/admin/dal";
import { dateTime, eur, orderNumber, RETURN_STATUS } from "@/lib/admin/format";
import { updateReturn } from "../actions";

export const metadata: Metadata = { title: "Devolución" };

export default async function ReturnPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePermission("orders");
  const id = Number((await params).id);
  const db = await getDb();
  const [r] = await db.select().from(returns).where(eq(returns.id, id));
  if (!r) notFound();
  const [[order], items] = await Promise.all([db.select().from(orders).where(eq(orders.id, r.orderId)), db.select().from(orderItems).where(eq(orderItems.orderId, r.orderId))]);
  if (!order) notFound();
  const value = r.items.reduce((sum, ri) => {
    const it = items.find((i) => i.id === ri.orderItemId);
    return sum + (it ? Math.round((it.total / it.quantity) * ri.quantity) : 0);
  }, 0);
  const left = order.total - order.refunded;

  const step = (op: string, label: string, extra?: React.ReactNode, cls = "a-btn") => (
    <ActionForm action={updateReturn} submit={label} buttonClass={cls}>
      <input type="hidden" name="id" value={r.id} />
      <input type="hidden" name="op" value={op} />
      {extra}
    </ActionForm>
  );

  return (
    <>
      <PageHead
        title={`Devolución ${r.id}`}
        sub={
          <>
            <Badge tone={RETURN_STATUS[r.status].tone}>{RETURN_STATUS[r.status].label}</Badge> Pedido <Link href={`/admin/orders/${order.id}`}>{orderNumber(order.id)}</Link> · {order.name} · {dateTime(r.createdAt)}
          </>
        }
      />
      <div className="a-grid a-grid-side">
        <Card title="Qué se devuelve">
          <table className="a-table">
            <tbody>
              {r.items.map((ri) => {
                const it = items.find((i) => i.id === ri.orderItemId);
                return (
                  <tr key={ri.orderItemId}>
                    <td>{it?.name}</td>
                    <td className="num">× {ri.quantity}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {r.reason && <p style={{ marginTop: 10 }}>Motivo: {r.reason}</p>}
          {r.note && <p className="a-muted">Nota: {r.note}</p>}
          {r.refundAmount != null && <p style={{ marginTop: 10 }}>Reembolsado: {eur(r.refundAmount)}</p>}
        </Card>
        <Card title="Siguiente paso">
          <div className="a-stack">
            {r.status === "requested" && (
              <>
                {step("approve", "Aprobar (el cliente la envía)", <input name="note" placeholder="Nota (opcional)" />, "a-btn a-btn-primary")}
                {step("reject", "Rechazar", <input name="note" placeholder="Motivo del rechazo" />, "a-btn a-btn-danger")}
              </>
            )}
            {r.status === "approved" &&
              step(
                "receive",
                "Marcar como recibida",
                <label className="a-check">
                  <input type="checkbox" name="restock" defaultChecked /> Está en buen estado: devolver al stock
                </label>,
                "a-btn a-btn-primary",
              )}
            {["approved", "received"].includes(r.status) &&
              can(admin.role, "orders.refund") &&
              step(
                "refund",
                "Reembolsar en Stripe",
                <>
                  <label className="a-field">
                    <span>Importe (€) · valor de lo devuelto {eur(value)}, máximo {eur(left)}</span>
                    <input name="amount" inputMode="decimal" defaultValue={(Math.min(value, left) / 100).toFixed(2)} />
                  </label>
                  <label className="a-check">
                    <input type="checkbox" name="confirm" /> Confirmo el reembolso. No se puede deshacer.
                  </label>
                </>,
                "a-btn a-btn-danger",
              )}
            {["refunded", "rejected"].includes(r.status) && <p className="a-muted">Cerrada.</p>}
          </div>
        </Card>
      </div>
    </>
  );
}
