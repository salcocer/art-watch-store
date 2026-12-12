import { isNotNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Card, Empty, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { eur } from "@/lib/admin/format";
import { bulkPrices } from "../../products/actions";
import { MarketingTabs } from "../tabs";

export const metadata: Metadata = { title: "Rebajas" };

export default async function SalesPage() {
  await requirePermission("marketing");
  const db = await getDb();
  const onSale = await db.select().from(products).where(isNotNull(products.compareAtCents));
  return (
    <>
      <PageHead title="Marketing" sub="Productos rebajados: salen con el precio tachado y en la colección «Temporada de regalos»." />
      <MarketingTabs current="sales" />
      <div className="a-grid a-grid-side">
        {onSale.length === 0 ? (
          <div className="a-card">
            <Empty>No hay nada rebajado.</Empty>
          </div>
        ) : (
          <ActionForm action={bulkPrices} className="a-stack">
            <input type="hidden" name="op" value="endsale" />
            <div className="a-table-wrap">
              <table className="a-table">
                <tbody>
                  {onSale.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <input type="checkbox" name="slugs" value={p.slug} defaultChecked aria-label={p.name} />
                      </td>
                      <td>
                        <Link href={`/admin/products/${p.slug}`}>{p.name}</Link>
                      </td>
                      <td className="num">
                        <s className="a-muted">{eur(p.compareAtCents)}</s> {eur(p.priceCents)}
                      </td>
                      <td className="num">−{Math.round((1 - p.priceCents / (p.compareAtCents ?? p.priceCents)) * 100)} %</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div>
              <button className="a-btn">Quitar la rebaja a los marcados</button>
            </div>
          </ActionForm>
        )}
        <Card title="Rebajar productos">
          <p>
            En <Link href="/admin/products">Productos</Link>, marca los que quieras y elige «Poner en rebajas» con el porcentaje. El precio actual queda tachado.
          </p>
        </Card>
      </div>
    </>
  );
}
