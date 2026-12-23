import { and, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { ContentList } from "@/components/admin/social-content";
import { SocialStudio } from "@/components/admin/studio/social";
import { Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { collections, orderItems, orders, products, stockMovements } from "@/db/schema";
import { can, requireAdmin } from "@/lib/admin/dal";
import { dateTime, eur, orderNumber } from "@/lib/admin/format";
import { MATERIALS } from "@/lib/admin/studio/bases";
import { productContent } from "@/lib/admin/social";
import { sameOriginUpload } from "@/lib/uploads";
import { deleteProduct, duplicateProduct } from "../actions";
import { ProductForm } from "../product-form";
import { PhotoManager } from "./photos";
import { PhotoStudio } from "./studio";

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
  const [cols, sales, moves, content] = await Promise.all([
    db.select({ slug: collections.slug, title: collections.title, rule: collections.rule }).from(collections),
    db
      .select({ id: orders.id, at: orders.paidAt, qty: orderItems.quantity, total: orderItems.total, editions: orderItems.editionNumbers })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(and(eq(orderItems.productSlug, slug)))
      .orderBy(desc(orders.createdAt))
      .limit(10),
    db.select().from(stockMovements).where(eq(stockMovements.productSlug, slug)).orderBy(desc(stockMovements.createdAt)).limit(10),
    productContent(db, slug),
  ]);
  const themes = cols.filter((c) => c.rule.type === "theme").map((c) => ({ slug: c.slug, title: c.title.es }));
  const { created } = await searchParams;
  const photo = (slot: string) => {
    const url = p.photos.find((x) => x.slot === slot)?.url;
    return url && sameOriginUpload(url);
  };
  const material = p.baseModel === "steel" ? "steel" : "leather";
  const noun = p.kind === "watch" ? "reloj" : "producto";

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
            <Card title="Generar las 5 fotos">
              <PhotoStudio slug={p.slug} defaultModel={p.baseModel} background={photo("background")} hasPhotos={p.photos.some((x) => x.slot)} />
            </Card>
          )}
        </div>
        {p.kind === "watch" && (
          <Card title="Contenido para redes" action={can(admin.role, "marketing") ? <Link href="/admin/social">Calendario</Link> : undefined}>
            <ContentList content={content} canSchedule={can(admin.role, "marketing")} />
            <SocialStudio
              watch={{
                slug: p.slug,
                name: p.name,
                price: eur(p.priceCents),
                strap: MATERIALS[material].strap,
                steel: material === "steel",
                photos: { watch: photo("watch"), background: photo("background"), wrist: photo("wrist"), wrist2: photo("wrist2") },
              }}
            />
          </Card>
        )}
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
        {editor && (
          <Card title={`Eliminar ${noun}`}>
            {sales.length > 0 ? (
              <p className="a-small a-muted">No se puede eliminar porque tiene pedidos. Si no lo quieres en la tienda, cambia su estado a «Archivado».</p>
            ) : (
              <ActionForm action={deleteProduct} submit={`Eliminar ${noun}`} buttonClass="a-btn a-btn-danger">
                <input type="hidden" name="slug" value={p.slug} />
                <p className="a-small a-muted">Se borra para siempre, con su historial de stock. Si solo quieres quitarlo de la tienda, archívalo.</p>
                <label className="a-check">
                  <input type="checkbox" name="confirm" /> Sí, eliminar «{p.name}»
                </label>
              </ActionForm>
            )}
          </Card>
        )}
      </div>
    </>
  );
}
