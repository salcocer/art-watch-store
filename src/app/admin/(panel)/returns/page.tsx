import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { orders, returns } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { day, orderNumber, RETURN_STATUS } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Devoluciones" };

export default async function ReturnsPage() {
  await requirePermission("orders");
  const db = await getDb();
  const rows = await db.select({ r: returns, o: orders }).from(returns).innerJoin(orders, eq(orders.id, returns.orderId)).orderBy(desc(returns.createdAt)).limit(200);
  return (
    <>
      <PageHead title="Devoluciones" sub="Se registran desde el pedido (botón «Registrar una devolución») cuando el cliente escribe." />
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>No hay devoluciones.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              {rows.map(({ r, o }) => (
                <tr key={r.id}>
                  <td>
                    <Link className="a-row-link" href={`/admin/returns/${r.id}`}>
                      Devolución {r.id}
                    </Link>
                  </td>
                  <td>
                    <Link href={`/admin/orders/${o.id}`}>{orderNumber(o.id)}</Link> · {o.name}
                  </td>
                  <td className="a-wrap">{r.reason}</td>
                  <td>
                    <Badge tone={RETURN_STATUS[r.status].tone}>{RETURN_STATUS[r.status].label}</Badge>
                  </td>
                  <td>{day(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
