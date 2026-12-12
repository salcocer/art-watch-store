import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { collections, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { saveCollection } from "../actions";
import { BannerEditor } from "./banner";

export const metadata: Metadata = { title: "Colección" };

const PATTERNS = ["speedlines", "sakura", "mecha", "kawaii", "enso", "waves", "cosmos"];

export default async function CollectionPage({ params }: { params: Promise<{ slug: string }> }) {
  await requirePermission("products");
  const { slug } = await params;
  const db = await getDb();
  const isNew = slug === "new";
  const [c] = isNew ? [undefined] : await db.select().from(collections).where(eq(collections.slug, slug));
  if (!isNew && !c) notFound();
  const all = await db.select({ slug: products.slug, name: products.name }).from(products).orderBy(asc(products.name));
  const r = c?.rule;
  const value = r && "value" in r ? r.value : "";
  const picked = r?.type === "manual" ? r.slugs : [];

  return (
    <>
      <PageHead title={c ? c.title.es : "Nueva colección"} sub={c && <Link href={`/collections/${c.slug}`}>Ver en la tienda ↗</Link>} />
      <div className="a-grid a-grid-side">
        <ActionForm action={saveCollection} submit="Guardar colección">
          {c && <input type="hidden" name="id" value={c.id} />}
          <Card title="Colección">
            <div className="a-form">
              <div className="a-form-row">
                <label className="a-field">
                  <span>Título (español)</span>
                  <input name="title_es" defaultValue={c?.title.es} required />
                </label>
                <label className="a-field">
                  <span>Título (inglés)</span>
                  <input name="title_en" defaultValue={c?.title.en} />
                </label>
              </div>
              <label className="a-field">
                <span>Dirección (slug)</span>
                <input name="slug" defaultValue={c?.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" />
              </label>
              <label className="a-field">
                <span>Descripción (español)</span>
                <input name="description_es" defaultValue={c?.description.es} />
              </label>
              <label className="a-field">
                <span>Descripción (inglés)</span>
                <input name="description_en" defaultValue={c?.description.en} />
              </label>
              <label className="a-check">
                <input type="checkbox" name="hidden" defaultChecked={c?.hidden} /> Ocultar en la tienda
              </label>
            </div>
          </Card>
          <Card title="Qué productos incluye">
            <div className="a-form">
              <label className="a-field">
                <span>Regla</span>
                <select name="rule_type" defaultValue={r?.type ?? "theme"}>
                  <option value="theme">Tema: productos con esta colección asignada (sale en portada y menú)</option>
                  <option value="kind">Un tipo de producto</option>
                  <option value="not-kind">Todo menos un tipo</option>
                  <option value="tag">Etiqueta (única / limitada)</option>
                  <option value="for-her">Marcados «Para ella»</option>
                  <option value="sale">Productos en rebajas</option>
                  <option value="manual">Elegidos a mano</option>
                </select>
              </label>
              <label className="a-field">
                <span>Valor (tema = la dirección de la colección; tipo = watch, strap o storage; etiqueta = unique o limited)</span>
                <input name="rule_value" defaultValue={value} />
              </label>
              <fieldset className="a-field" style={{ border: 0, padding: 0 }}>
                <span>Elegidos a mano</span>
                <div style={{ maxHeight: 220, overflowY: "auto", border: "1px solid var(--a-line)", borderRadius: 6, padding: 8 }}>
                  {all.map((p) => (
                    <label key={p.slug} className="a-check a-small">
                      <input type="checkbox" name="rule_slugs" value={p.slug} defaultChecked={picked.includes(p.slug)} /> {p.name}
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
          </Card>
          <Card title="Ilustración provisional">
            <div className="a-form-row">
              <select name="art_pattern" defaultValue={c?.art.pattern ?? "speedlines"} aria-label="Patrón">
                {PATTERNS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <input name="art_c1" type="color" defaultValue={c?.art.colors[0] ?? "#ffd23f"} aria-label="Color 1" />
              <input name="art_c2" type="color" defaultValue={c?.art.colors[1] ?? "#40bec1"} aria-label="Color 2" />
              <input name="art_c3" type="color" defaultValue={c?.art.colors[2] ?? "#124370"} aria-label="Color 3" />
            </div>
          </Card>
        </ActionForm>
        {c && (
          <Card title="Imagen">
            <BannerEditor slug={c.slug} banner={c.banner} />
          </Card>
        )}
      </div>
    </>
  );
}
