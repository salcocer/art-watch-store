import { asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { orderItems, orders } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { countryName, day, orderNumber } from "@/lib/admin/format";
import { getStoreSettings } from "@/lib/catalog-server";
import { PrintButton } from "./print-button";

// Packing slip: what goes in the box, the gift note, and no prices.
export default async function SlipPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("orders");
  const id = Number((await params).id);
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) notFound();
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id)).orderBy(asc(orderItems.id));
  const store = await getStoreSettings();
  const a = order.shippingAddress;
  const es = order.locale !== "en";

  return (
    <div className="a-slip">
      <div className="a-noprint a-actions" style={{ marginBottom: 16 }}>
        <PrintButton />
      </div>
      <header style={{ display: "flex", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ letterSpacing: "0.15em" }}>{store.name.toUpperCase()}</h1>
          <p className="a-muted">{store.email}</p>
        </div>
        <div style={{ textAlign: "right" }}>
          <strong>{es ? "Pedido" : "Order"} {orderNumber(order.id)}</strong>
          <p className="a-muted">{day(order.paidAt ?? order.createdAt)}</p>
        </div>
      </header>
      {a && (
        <section style={{ marginBottom: 24 }}>
          <h2>{es ? "Enviar a" : "Ship to"}</h2>
          <p>
            {a.name}
            <br />
            {a.line1}
            {a.line2 && <>, {a.line2}</>}
            <br />
            {a.postal_code} {a.city}
            {a.state && `, ${a.state}`}
            <br />
            {countryName(a.country)}
            {order.phone && (
              <>
                <br />
                {order.phone}
              </>
            )}
          </p>
        </section>
      )}
      <table className="a-table" style={{ marginBottom: 24 }}>
        <thead>
          <tr>
            <th>{es ? "Artículo" : "Item"}</th>
            <th className="num">{es ? "Cantidad" : "Qty"}</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id}>
              <td>
                {i.name}
                {i.editionNumbers?.length ? <span className="a-muted"> · nº {i.editionNumbers.join(", ")}</span> : null}
              </td>
              <td className="num">{i.quantity}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {order.giftNote && (
        <section className="a-gift" style={{ marginBottom: 24 }}>
          {es ? "Nota de regalo" : "Gift note"}: «{order.giftNote}»
        </section>
      )}
      <p className="a-muted a-small">
        {es
          ? `Gracias por tu pedido. Tienes ${store.returnDays} días para devolver piezas no personalizadas: escríbenos a ${store.email}.`
          : `Thank you for your order. You have ${store.returnDays} days to return non-personalised pieces: write to ${store.email}.`}
      </p>
    </div>
  );
}
