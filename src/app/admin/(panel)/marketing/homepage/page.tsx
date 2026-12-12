import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { getHomepage } from "@/lib/catalog-server";
import { saveHomepage } from "../actions";
import { MarketingTabs } from "../tabs";
import { HeroImage } from "./hero-image";

export const metadata: Metadata = { title: "Portada" };

export default async function HomepageEditor() {
  await requirePermission("marketing");
  const db = await getDb();
  const [home, list] = await Promise.all([
    getHomepage(),
    db.select({ slug: products.slug, name: products.name, stock: products.stock }).from(products).where(eq(products.status, "published")).orderBy(asc(products.name)),
  ]);
  return (
    <>
      <PageHead title="Marketing" sub="Las diapositivas del principio, el reloj destacado y el carrusel de favoritos." />
      <MarketingTabs current="homepage" />
      <div className="a-stack">
        {home.hero.map((h, i) => (
          <Card key={i} title={`Foto de la diapositiva ${i + 1}`}>
            <HeroImage index={i} image={h.image} />
          </Card>
        ))}
        <ActionForm action={saveHomepage} submit="Guardar portada">
          <div className="a-grid a-grid-3">
            {home.hero.map((h, i) => (
              <Card key={i} title={`Diapositiva ${i + 1}`}>
                <div className="a-form">
                  <input name={`h${i}_eyebrow_es`} defaultValue={h.eyebrow.es} placeholder="Antetítulo (ES)" />
                  <input name={`h${i}_eyebrow_en`} defaultValue={h.eyebrow.en} placeholder="Eyebrow (EN)" />
                  <input name={`h${i}_title_es`} defaultValue={h.title.es} placeholder="Título (ES)" required />
                  <input name={`h${i}_title_en`} defaultValue={h.title.en} placeholder="Title (EN)" />
                  <input name={`h${i}_cta_es`} defaultValue={h.cta.es} placeholder="Botón (ES)" />
                  <input name={`h${i}_cta_en`} defaultValue={h.cta.en} placeholder="Button (EN)" />
                  <label className="a-field">
                    <span>Enlace (empieza por /)</span>
                    <input name={`h${i}_href`} defaultValue={h.href} />
                  </label>
                  <label className="a-field">
                    <span>Reloj dibujado si no hay foto</span>
                    <select name={`h${i}_product`} defaultValue={h.product ?? ""}>
                      <option value="">Ilustración genérica</option>
                      {list.map((p) => (
                        <option key={p.slug} value={p.slug}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </Card>
            ))}
          </div>
          <div className="a-grid a-grid-2">
            <Card title="Reloj destacado">
              <select name="featured" defaultValue={home.featured}>
                {list.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                    {p.stock === 0 ? " (agotado)" : ""}
                  </option>
                ))}
              </select>
            </Card>
            <Card title="Favoritos (carrusel)">
              <div style={{ maxHeight: 260, overflowY: "auto" }}>
                {list.map((p) => (
                  <label key={p.slug} className="a-check a-small">
                    <input type="checkbox" name="favorites" value={p.slug} defaultChecked={home.favorites.includes(p.slug)} /> {p.name}
                    {p.stock === 0 ? " (agotado)" : ""}
                  </label>
                ))}
              </div>
            </Card>
          </div>
        </ActionForm>
      </div>
    </>
  );
}
