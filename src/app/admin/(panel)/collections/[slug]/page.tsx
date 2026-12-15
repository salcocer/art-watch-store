import { asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { collections, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { LINKED_COLLECTIONS } from "@/lib/nav";
import { deleteCollection, duplicateCollection, saveCollection } from "../actions";
import { BannerEditor } from "./banner";

export const metadata: Metadata = { title: "Colección" };

const PATTERNS = ["speedlines", "sakura", "mecha", "kawaii", "enso", "waves", "cosmos"];

export default async function CollectionPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ saved?: string }> }) {
  await requirePermission("products");
  const { slug } = await params;
  const { saved } = await searchParams;
  const db = await getDb();
  const isNew = slug === "new";
  const [c] = isNew ? [undefined] : await db.select().from(collections).where(eq(collections.slug, slug));
  if (!isNew && !c) notFound();
  const all = await db.select({ slug: products.slug, name: products.name }).from(products).orderBy(asc(products.name));
  const r = c?.rule;
  const value = r && "value" in r ? r.value : "";
  const picked = r?.type === "manual" ? r.slugs : [];
  const linked = c ? LINKED_COLLECTIONS[c.slug] : undefined;
  const assigned = c && r?.type === "theme" ? (await db.select({ id: products.id }).from(products).where(eq(products.theme, c.slug))).length : 0;

  return (
    <>
      <PageHead title={c ? c.title.es : "Nueva colección"} sub={c && !c.hidden && <Link href={`/collections/${c.slug}`}>Ver en la tienda ↗</Link>}>
        {c && (
          <form action={duplicateCollection}>
            <input type="hidden" name="slug" value={c.slug} />
            <button className="a-btn">Duplicar</button>
          </form>
        )}
      </PageHead>
      {saved && <Notice tone="ok">Colección guardada con su nueva dirección.</Notice>}
      {c?.hidden && (
        <Notice>
          Esta colección está oculta: no sale en la tienda y su página no existe para los clientes.
          {linked ? ` Ojo: la web la enlaza desde ${linked}, y esos enlaces llevan ahora a «página no encontrada».` : ""}
        </Notice>
      )}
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
                <input name="slug" defaultValue={c?.slug} required pattern="[a-z0-9]+(-[a-z0-9]+)*" readOnly={Boolean(linked)} />
                {linked && <span className="a-small a-muted">No se puede cambiar: la web la enlaza desde {linked}.</span>}
              </label>
              <label className="a-field">
                <span>Descripción (español)</span>
                <input name="description_es" defaultValue={c?.description.es} />
              </label>
              <label className="a-field">
                <span>Descripción (inglés)</span>
                <input name="description_en" defaultValue={c?.description.en} />
              </label>
              {c?.slug !== "all" && (
                <label className="a-check">
                  <input type="checkbox" name="hidden" defaultChecked={c?.hidden} /> Ocultar en la tienda
                </label>
              )}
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
          <div className="a-stack">
            <Card title="Imagen">
              <BannerEditor slug={c.slug} banner={c.banner} />
            </Card>
            <Card title="Eliminar colección">
              {linked ? (
                <p className="a-small a-muted">No se puede eliminar: la web la enlaza desde {linked}. Si no la quieres en la tienda, ocúltala.</p>
              ) : (
                <ActionForm action={deleteCollection} submit="Eliminar colección" buttonClass="a-btn a-btn-danger">
                  <input type="hidden" name="slug" value={c.slug} />
                  <p className="a-small a-muted">
                    Se borra para siempre; su dirección dejará de existir.
                    {assigned > 0 &&
                      ` ${assigned === 1 ? "El producto que tiene asignado sigue" : `Los ${assigned} productos que tiene asignados siguen`} en la tienda, sin colección temática.`}{" "}
                    Si solo quieres quitarla de la tienda, ocúltala.
                  </p>
                  <label className="a-check">
                    <input type="checkbox" name="confirm" /> Sí, eliminar «{c.title.es}»
                  </label>
                </ActionForm>
              )}
            </Card>
          </div>
        )}
      </div>
    </>
  );
}
