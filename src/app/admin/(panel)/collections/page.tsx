import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead, Tabs, Thumb } from "@/components/admin/ui";
import { Icon } from "@/components/icons";
import { getDb } from "@/db";
import { collections, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { matchesRule, type CollectionRule } from "@/lib/catalog";
import { toProduct } from "@/lib/catalog-server";
import { HIDDEN_COLLECTIONS, LINKED_COLLECTIONS } from "@/lib/nav";
import { moveCollection, toggleCollectionHidden } from "./actions";

export const metadata: Metadata = { title: "Colecciones" };

function ruleLabel(r: CollectionRule) {
  switch (r.type) {
    case "theme":
      return "Tema (portada y menú Colecciones)";
    case "kind":
      return `Tipo: ${r.value}`;
    case "not-kind":
      return `Todo menos: ${r.value}`;
    case "tag":
      return `Etiqueta: ${r.value === "unique" ? "pieza única" : "edición limitada"}`;
    case "for-her":
      return "Marcados «Para ella»";
    case "sale":
      return "Productos en rebajas";
    case "manual":
      return `Elegidos a mano (${r.slugs.length})`;
  }
}

type Props = { searchParams: Promise<{ show?: string; q?: string }> };

export default async function CollectionsPage({ searchParams }: Props) {
  await requirePermission("products");
  const { show = "all", q = "" } = await searchParams;
  const db = await getDb();
  const [cols, rows] = await Promise.all([db.select().from(collections).orderBy(asc(collections.sort), asc(collections.id)), db.select().from(products)]);
  const published = rows.filter((p) => p.status === "published").map(toProduct);
  const term = q.trim().toLowerCase();
  const list = cols.filter(
    (c) =>
      (show === "all" || (show === "hidden") === c.hidden) &&
      (!term || c.slug.includes(term) || c.title.es.toLowerCase().includes(term) || c.title.en.toLowerCase().includes(term)),
  );
  // Reordering only makes sense on the full, unfiltered list.
  const reorder = show === "all" && !term;
  const tab = (key: string) => `/admin/collections?show=${key}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <>
      <PageHead title="Colecciones" sub="Las colecciones temáticas aparecen en la portada y en el menú Colecciones, en este orden. El ojo las muestra u oculta en la tienda.">
        <Link className="a-btn a-btn-primary" href="/admin/collections/new">
          Nueva colección
        </Link>
      </PageHead>
      <Tabs
        current={show}
        tabs={[
          { key: "all", label: `Todas (${cols.length})`, href: tab("all") },
          { key: "visible", label: `Visibles (${cols.filter((c) => !c.hidden).length})`, href: tab("visible") },
          { key: "hidden", label: `Ocultas (${cols.filter((c) => c.hidden).length})`, href: tab("hidden") },
        ]}
      />
      <form className="a-filters">
        <input type="hidden" name="show" value={show} />
        <input name="q" defaultValue={q} placeholder="Buscar" />
        <button className="a-btn">Buscar</button>
      </form>
      {list.length === 0 ? (
        <div className="a-card">
          <Empty>No hay colecciones con estos filtros.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <thead>
              <tr>
                <th>Colección</th>
                <th>Qué incluye</th>
                <th className="num">Productos</th>
                <th>Estado</th>
                {reorder && <th>Orden</th>}
              </tr>
            </thead>
            <tbody>
              {list.map((c, i) => (
                <tr key={c.id} style={c.hidden ? { opacity: 0.6 } : undefined}>
                  <td>
                    <Link className="a-row-link" href={`/admin/collections/${c.slug}`} style={{ display: "flex", gap: 10, alignItems: "center" }}>
                      <Thumb src={c.banner} />
                      <span>
                        {c.title.es}
                        <span className="a-small a-muted" style={{ display: "block" }}>
                          /collections/{c.slug}
                        </span>
                      </span>
                    </Link>
                  </td>
                  <td>{ruleLabel(c.rule)}</td>
                  <td className="num">{published.filter((p) => matchesRule(p, c.rule)).length}</td>
                  <td>
                    {c.slug !== "all" && (
                      <button
                        type="submit"
                        form="toggle-hidden"
                        name="slug"
                        value={c.slug}
                        className="a-btn a-btn-sm a-eye"
                        title={c.hidden ? "Mostrar en la tienda" : "Ocultar de la tienda"}
                        aria-label={c.hidden ? `Mostrar ${c.title.es}` : `Ocultar ${c.title.es}`}
                      >
                        <Icon name={c.hidden ? "eyeOff" : "eye"} size={16} />
                      </button>
                    )}{" "}
                    {c.hidden ? <Badge>Oculta</Badge> : <Badge tone="green">Visible</Badge>}{" "}
                    {!c.hidden && c.rule.type === "theme" && HIDDEN_COLLECTIONS.includes(c.slug) && <Badge tone="grey">Fuera del menú</Badge>}{" "}
                    {LINKED_COLLECTIONS[c.slug] && (
                      <span title={`La web la enlaza desde ${LINKED_COLLECTIONS[c.slug]}: no se puede eliminar ni cambiar de dirección.`}>
                        <Badge tone="navy">Fija</Badge>
                      </span>
                    )}
                  </td>
                  {reorder && (
                    <td>
                      <div className="a-actions">
                        {i > 0 && (
                          <form action={moveCollection}>
                            <input type="hidden" name="slug" value={c.slug} />
                            <input type="hidden" name="dir" value="up" />
                            <button className="a-btn a-btn-sm" aria-label={`Subir ${c.title.es}`}>
                              ↑
                            </button>
                          </form>
                        )}
                        {i < list.length - 1 && (
                          <form action={moveCollection}>
                            <input type="hidden" name="slug" value={c.slug} />
                            <input type="hidden" name="dir" value="down" />
                            <button className="a-btn a-btn-sm" aria-label={`Bajar ${c.title.es}`}>
                              ↓
                            </button>
                          </form>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="a-small a-muted" style={{ marginTop: 10 }}>
        «Fija»: la web enlaza esa colección desde el menú, el pie de página o la portada, así que no se puede eliminar ni cambiar de dirección (sí ocultar).
      </p>
      {/* The eye buttons point here with form="toggle-hidden". */}
      <form id="toggle-hidden" action={toggleCollectionHidden} hidden />
    </>
  );
}
