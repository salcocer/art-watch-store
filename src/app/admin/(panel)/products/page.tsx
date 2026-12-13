import { and, asc, eq, ilike, or, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Empty, PageHead, Tabs, Thumb } from "@/components/admin/ui";
import { Icon } from "@/components/icons";
import { getDb } from "@/db";
import { collections, products } from "@/db/schema";
import { can, requireAdmin } from "@/lib/admin/dal";
import { eur } from "@/lib/admin/format";
import { bulkPrices, toggleHomeCarousel, toggleProductStatus } from "./actions";

export const metadata: Metadata = { title: "Productos" };

const KIND = { watch: "Reloj", strap: "Correa", storage: "Estuche" };
const STATUS = { published: ["Publicado", "green"], draft: ["Borrador", "amber"], archived: ["Archivado", "grey"] } as const;

type Props = { searchParams: Promise<{ status?: string; kind?: string; theme?: string; q?: string }> };

export default async function ProductsPage({ searchParams }: Props) {
  const admin = await requireAdmin();
  const editor = can(admin.role, "products");
  if (!editor && !can(admin.role, "products.photos")) return null;
  const { status = "published", kind = "", theme = "", q = "" } = await searchParams;
  const db = await getDb();
  const where: SQL[] = [];
  if (status !== "all") where.push(eq(products.status, status as never));
  if (kind) where.push(eq(products.kind, kind as never));
  if (theme) where.push(eq(products.theme, theme));
  if (q.trim()) where.push(or(ilike(products.name, `%${q.trim()}%`), ilike(products.slug, `%${q.trim()}%`))!);
  const [rows, themes] = await Promise.all([
    db.select().from(products).where(where.length ? and(...where) : undefined).orderBy(asc(products.sort), asc(products.id)),
    db.select({ slug: collections.slug, title: collections.title, rule: collections.rule }).from(collections),
  ]);
  const themeList = themes.filter((c) => c.rule.type === "theme");
  const base = (s: string) => `/admin/products?status=${s}${kind ? `&kind=${kind}` : ""}${theme ? `&theme=${theme}` : ""}`;

  return (
    <>
      <PageHead title="Productos" sub={editor ? "Todo lo que se vende en la tienda. Los cambios se ven en la web al guardar." : "Puedes subir y ordenar fotos de los productos."}>
        {editor && (
          <Link className="a-btn a-btn-primary" href="/admin/products/new">
            Nuevo producto
          </Link>
        )}
      </PageHead>
      <Tabs
        current={status}
        tabs={[
          { key: "published", label: "Publicados", href: base("published") },
          { key: "draft", label: "Borradores", href: base("draft") },
          { key: "archived", label: "Archivados", href: base("archived") },
          { key: "all", label: "Todos", href: base("all") },
        ]}
      />
      <form className="a-filters">
        <input type="hidden" name="status" value={status} />
        <input name="q" defaultValue={q} placeholder="Buscar" />
        <select name="kind" defaultValue={kind}>
          <option value="">Todos los tipos</option>
          {Object.entries(KIND).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select name="theme" defaultValue={theme}>
          <option value="">Todas las colecciones</option>
          {themeList.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.title.es}
            </option>
          ))}
        </select>
        <button className="a-btn">Filtrar</button>
      </form>
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>No hay productos con estos filtros.</Empty>
        </div>
      ) : (
        <ActionForm action={bulkPrices} className="a-stack" resetOnSuccess>
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr>
                  {editor && <th />}
                  <th>Producto</th>
                  <th>Tipo</th>
                  <th>Colección</th>
                  <th className="num">Precio</th>
                  <th className="num">Stock</th>
                  <th>Estado</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id}>
                    {editor && (
                      <td>
                        <input type="checkbox" name="slugs" value={p.slug} aria-label={`Elegir ${p.name}`} />
                      </td>
                    )}
                    <td>
                      <Link href={`/admin/products/${p.slug}`} className="a-row-link" style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <Thumb src={p.photos[0]?.url} alt="" />
                        {p.name}
                      </Link>
                    </td>
                    <td>{KIND[p.kind]}</td>
                    <td>{themeList.find((c) => c.slug === p.theme)?.title.es ?? "—"}</td>
                    <td className="num">
                      {eur(p.priceCents)}
                      {p.compareAtCents && <div className="a-small a-muted" style={{ textDecoration: "line-through" }}>{eur(p.compareAtCents)}</div>}
                    </td>
                    <td className="num">{p.stock == null ? <span className="a-muted">Por encargo</span> : p.stock === 0 ? <Badge tone="red">Agotado</Badge> : p.stock}</td>
                    <td>
                      {editor && p.status !== "archived" && (
                        <button
                          type="submit"
                          form="toggle-status"
                          name="slug"
                          value={p.slug}
                          className="a-btn a-btn-sm a-eye"
                          title={p.status === "published" ? "Pasar a borrador (ocultar de la tienda)" : "Publicar en la tienda"}
                          aria-label={p.status === "published" ? `Pasar ${p.name} a borrador` : `Publicar ${p.name}`}
                        >
                          <Icon name={p.status === "published" ? "eye" : "eyeOff"} size={16} />
                        </button>
                      )}{" "}
                      {editor && (
                        <button
                          type="submit"
                          form="toggle-carousel"
                          name="slug"
                          value={p.slug}
                          className={`a-btn a-btn-sm a-eye a-star${p.homeCarousel ? " is-on" : ""}`}
                          title={p.homeCarousel ? "Quitar del slideshow de inicio" : "Mostrar en el slideshow de inicio"}
                          aria-label={p.homeCarousel ? `Quitar ${p.name} del slideshow de inicio` : `Mostrar ${p.name} en el slideshow de inicio`}
                          aria-pressed={p.homeCarousel}
                        >
                          {p.homeCarousel ? "★" : "☆"}
                        </button>
                      )}{" "}
                      <Badge tone={STATUS[p.status][1]}>{STATUS[p.status][0]}</Badge> {p.tag === "unique" && <Badge tone="navy">Única</Badge>} {p.tag === "limited" && <Badge tone="navy">Limitada</Badge>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {editor && (
            <div className="a-card">
              <div className="a-filters" style={{ marginBottom: 0 }}>
                <strong>Con los marcados:</strong>
                <select name="op" defaultValue="sale">
                  <option value="sale">Poner en rebajas (−%)</option>
                  <option value="endsale">Quitar rebajas</option>
                  <option value="up">Subir precio (+%)</option>
                  <option value="down">Bajar precio (−%)</option>
                  <option value="status">Cambiar estado</option>
                </select>
                <input name="percent" placeholder="%" inputMode="decimal" style={{ minWidth: 70, width: 70 }} />
                <select name="status" defaultValue="published">
                  <option value="published">Publicado</option>
                  <option value="draft">Borrador</option>
                  <option value="archived">Archivado</option>
                </select>
                <button className="a-btn a-btn-primary">Aplicar</button>
              </div>
              <p className="a-small a-muted" style={{ marginTop: 6 }}>
                Las rebajas tachan el precio actual y ponen el producto en la colección «Temporada de regalos».
              </p>
            </div>
          )}
        </ActionForm>
      )}
      {/* The eye buttons point here with form="toggle-status", so they don't submit the bulk form. */}
      {editor && <form id="toggle-status" action={toggleProductStatus} hidden />}
      {editor && <form id="toggle-carousel" action={toggleHomeCarousel} hidden />}
    </>
  );
}
