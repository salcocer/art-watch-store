import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { collections, orderItems, orders, products, stockMovements } from "@/db/schema";
import { can, requireAdmin } from "@/lib/admin/dal";
import { dateTime, eur, orderNumber } from "@/lib/admin/format";
import { duplicateProduct } from "../actions";
import { ProductForm } from "../product-form";
import { MockupMaker, PhotoManager } from "./photos";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ created?: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Producto ${(await params).slug}` };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const admin = await requireAdmin();
  const editor = can(admin.role, "products");
  if (!editor && !can(admin.role, "products.photos")) notFound();
  const { slug } = await params;
  const db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.slug, slug));
  if (!p) notFound();
  const [cols, sales, moves] = await Promise.all([
    db.select({ slug: collections.slug, title: collections.title, rule: collections.rule }).from(collections),
    db
      .select({ id: orders.id, at: orders.paidAt, qty: orderItems.quantity, total: orderItems.total, editions: orderItems.editionNumbers })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orderItems.productSlug, slug)))
      .orderBy(desc(orders.createdAt))
      .limit(10),
    db.select().from(stockMovements).where(eq(stockMovements.productSlug, slug)).orderBy(desc(stockMovements.createdAt)).limit(10),
  ]);
  const themes = cols.filter((c) => c.rule.type === "theme").map((c) => ({ slug: c.slug, title: c.title.es }));
  const { created } = await searchParams;

  return (
    <>
      <PageHead title={p.name} sub={<Link href={`/products/${p.slug}`}>Ver en la tienda ↗</Link>}>
        {editor && (
          <form action={duplicateProduct}>
            <input type="hidden" name="slug" value={p.slug} />
            <button className="a-btn">Duplicar</button>
          </form>
        )}
      </PageHead>
      <div className="a-stack">
        {created && <Notice tone="ok">Producto creado como borrador. Añade fotos y publícalo cuando esté listo.</Notice>}
        {p.rights?.source === "unknown" || !p.rights ? <Notice tone="warn">Los derechos de la ilustración están sin comprobar.</Notice> : null}
        <div className="a-grid a-grid-2">
          <Card title="Fotos">
            <PhotoManager slug={p.slug} photos={p.photos} />
          </Card>
          {p.kind === "watch" && (
            <Card title="Generar foto con un reloj base">
              <MockupMaker slug={p.slug} defaultModel={p.baseModel} />
            </Card>
          )}
        </div>
        <ProductForm product={p} themes={themes} readOnly={!editor} />
        <div className="a-grid a-grid-2">
          <Card title="Últimas ventas">
            {sales.length === 0 ? (
              <p className="a-muted">Sin ventas todavía.</p>
            ) : (
              <table className="a-table">
                <tbody>
                  {sales.map((s, i) => (
                    <tr key={i}>
                      <td>
                        <Link href={`/admin/orders/${s.id}`}>{orderNumber(s.id)}</Link>
                      </td>
                      <td>{dateTime(s.at)}</td>
                      <td className="num">× {s.qty}</td>
                      <td>{s.editions?.length ? `nº ${s.editions.join(", ")}` : ""}</td>
                      <td className="num">{eur(s.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          <Card title="Movimientos de stock" action={<Link href="/admin/stock">Stock</Link>}>
            {moves.length === 0 ? (
              <p className="a-muted">Sin movimientos.</p>
            ) : (
              <table className="a-table">
                <tbody>
                  {moves.map((m) => (
                    <tr key={m.id}>
                      <td>{dateTime(m.createdAt)}</td>
                      <td>{m.reason}</td>
                      <td className="num">{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
                      <td className="a-wrap a-small">{m.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}
