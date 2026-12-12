import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageHead, Thumb } from "@/components/admin/ui";
import { getDb } from "@/db";
import { collections, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { matchesRule, type CollectionRule } from "@/lib/catalog";
import { toProduct } from "@/lib/catalog-server";
import { moveCollection } from "./actions";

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

export default async function CollectionsPage() {
  await requirePermission("products");
  const db = await getDb();
  const [cols, rows] = await Promise.all([db.select().from(collections).orderBy(asc(collections.sort), asc(collections.id)), db.select().from(products)]);
  const published = rows.filter((p) => p.status === "published").map(toProduct);
  return (
    <>
      <PageHead title="Colecciones" sub="Las colecciones temáticas aparecen en la portada y en el menú Colecciones, en este orden.">
        <Link className="a-btn a-btn-primary" href="/admin/collections/new">
          Nueva colección
        </Link>
      </PageHead>
      <div className="a-table-wrap">
        <table className="a-table">
          <thead>
            <tr>
              <th>Colección</th>
              <th>Qué incluye</th>
              <th className="num">Productos</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {cols.map((c, i) => (
              <tr key={c.id} style={c.hidden ? { opacity: 0.55 } : undefined}>
                <td>
                  <Link className="a-row-link" href={`/admin/collections/${c.slug}`} style={{ display: "flex", gap: 10, alignItems: "center" }}>
                    <Thumb src={c.banner} />
                    {c.title.es}
                  </Link>
                  {c.hidden && <Badge>Oculta</Badge>}
                </td>
                <td>{ruleLabel(c.rule)}</td>
                <td className="num">{published.filter((p) => matchesRule(p, c.rule)).length}</td>
                <td>
                  <div className="a-actions">
                    {i > 0 && (
                      <form action={moveCollection}>
                        <input type="hidden" name="slug" value={c.slug} />
                        <input type="hidden" name="dir" value="up" />
                        <button className="a-btn a-btn-sm" aria-label="Subir">↑</button>
                      </form>
                    )}
                    {i < cols.length - 1 && (
                      <form action={moveCollection}>
                        <input type="hidden" name="slug" value={c.slug} />
                        <input type="hidden" name="dir" value="down" />
                        <button className="a-btn a-btn-sm" aria-label="Bajar">↓</button>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
