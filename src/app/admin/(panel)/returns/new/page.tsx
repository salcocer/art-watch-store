import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { orderItems, orders, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { daysLeft, orderNumber } from "@/lib/admin/format";
import { getStoreSettings } from "@/lib/catalog-server";
import { createReturn } from "../actions";

export const metadata: Metadata = { title: "Nueva devolución" };

export default async function NewReturnPage({ searchParams }: { searchParams: Promise<{ order?: string }> }) {
  await requirePermission("orders");
  const orderId = Number((await searchParams).order);
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order) notFound();
  const [items, store] = await Promise.all([
    db.select({ i: orderItems, personalised: products.personalised }).from(orderItems).leftJoin(products, eq(products.slug, orderItems.productSlug)).where(eq(orderItems.orderId, orderId)),
    getStoreSettings(),
  ]);
  // The window counts from delivery (or shipping, if delivery wasn't recorded).
  const from = order.deliveredAt ?? order.shippedAt;
  const left = from ? store.returnDays + (daysLeft(from) ?? 0) : null;
  return (
    <>
      <PageHead title={`Devolución del pedido ${orderNumber(order.id)}`} sub={`${order.name} · ${order.email}`} />
      <div className="a-stack" style={{ maxWidth: 760 }}>
        {left !== null && left < 0 && <Notice tone="warn">Han pasado más de {store.returnDays} días desde la entrega: estás fuera del plazo de devolución.</Notice>}
        {order.kind === "commission" && <Notice tone="warn">Es un encargo personalizado: no admite devolución salvo defecto.</Notice>}
        <Card>
          <ActionForm action={createReturn} submit="Registrar devolución">
            <input type="hidden" name="order" value={order.id} />
            <table className="a-table">
              <tbody>
                {items.map(({ i, personalised }) => (
                  <tr key={i.id}>
                    <td>
                      {i.name} {personalised && <span className="a-badge a-badge-amber">Personalizado</span>}
                    </td>
                    <td>
                      <input name={`qty_${i.id}`} type="number" min={0} max={i.quantity} defaultValue={personalised ? 0 : i.quantity} style={{ width: 80 }} aria-label={`Cantidad de ${i.name}`} /> de {i.quantity}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <label className="a-field">
              <span>Motivo</span>
              <textarea name="reason" rows={3} />
            </label>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
