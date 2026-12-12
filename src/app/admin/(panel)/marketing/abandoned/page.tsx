import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Empty, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { checkoutSessions } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { dateTime, eur } from "@/lib/admin/format";
import { getCatalog } from "@/lib/catalog-server";
import { MarketingTabs } from "../tabs";

export const metadata: Metadata = { title: "Pagos abandonados" };

export default async function AbandonedPage() {
  await requirePermission("marketing");
  const db = await getDb();
  const [rows, catalog] = await Promise.all([db.select().from(checkoutSessions).where(eq(checkoutSessions.status, "expired")).orderBy(desc(checkoutSessions.createdAt)).limit(100), getCatalog()]);
  return (
    <>
      <PageHead title="Marketing" sub="Pagos que se abrieron y se cerraron sin pagar: qué productos dudan los clientes." />
      <MarketingTabs current="abandoned" />
      <Notice tone="info">Escribir a estas personas para recuperar la venta necesita su consentimiento previo para recibir comunicaciones comerciales. Sin él, úsalo solo como información.</Notice>
      {rows.length === 0 ? (
        <div className="a-card" style={{ marginTop: 12 }}>
          <Empty>Ningún pago abandonado.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap" style={{ marginTop: 12 }}>
          <table className="a-table">
            <tbody>
              {rows.map((r) => (
                <tr key={r.id}>
                  <td>{dateTime(r.createdAt)}</td>
                  <td className="a-wrap">{r.items.map((i) => `${i.qty} × ${catalog.find(i.slug)?.name ?? i.slug}`).join(", ")}</td>
                  <td className="num">{eur(r.totalCents)}</td>
                  <td>{r.email ?? <span className="a-muted">Sin email</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
