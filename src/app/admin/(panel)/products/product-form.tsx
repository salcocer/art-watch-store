import { ActionForm } from "@/components/admin/action-form";
import { Card } from "@/components/admin/ui";
import type { products } from "@/db/schema";
import { MATERIALS } from "@/lib/admin/studio/bases";
import { saveProduct } from "./actions";

type Product = typeof products.$inferSelect;

const PATTERNS = ["speedlines", "sakura", "mecha", "kawaii", "enso", "waves", "cosmos"];
const TAX_CODES = [
  { value: "", label: "Automático según el tipo" },
  { value: "txcd_30060016", label: "Relojes (txcd_30060016)" },
  { value: "txcd_30060007", label: "Joyería (txcd_30060007)" },
  { value: "txcd_30060010", label: "Accesorios (txcd_30060010)" },
  { value: "txcd_99999999", label: "Bienes en general (txcd_99999999)" },
];
const euros = (c: number | null | undefined) => (c == null ? "" : (c / 100).toFixed(2));

/** Create and edit form for a product. Without edit rights the fields are read-only. */
export function ProductForm({ product, themes, readOnly }: { product?: Product; themes: { slug: string; title: string }[]; readOnly?: boolean }) {
  const p = product;
  const fields = (
    <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="a-grid a-grid-side">
        <div className="a-stack">
          <Card title="Producto">
            <div className="a-form">
              <div className="a-form-row">
                <label className="a-field">
                  <span>Nombre</span>
                  <input name="name" defaultValue={p?.name} required />
                  <small>{p ? `Dirección: /products/${p.slug} (cambia si cambias el nombre)` : "La dirección se crea sola a partir del nombre, en minúsculas."}</small>
                </label>
              </div>
              <div className="a-form-row">
                <label className="a-field">
                  <span>Lema (español)</span>
                  <input name="tagline_es" defaultValue={p?.tagline.es} required />
                </label>
                <label className="a-field">
                  <span>Lema (inglés)</span>
                  <input name="tagline_en" defaultValue={p?.tagline.en} />
                </label>
              </div>
              <label className="a-field">
                <span>Descripción (español)</span>
                <textarea name="description_es" rows={4} defaultValue={p?.description.es} required />
              </label>
              <label className="a-field">
                <span>Descripción (inglés)</span>
                <textarea name="description_en" rows={4} defaultValue={p?.description.en} />
              </label>
            </div>
          </Card>
          <Card title="Precio y stock">
            <div className="a-form">
              <div className="a-form-row">
                <label className="a-field">
                  <span>Precio (€, IVA incluido)</span>
                  <input name="price" inputMode="decimal" defaultValue={euros(p?.priceCents)} required />
                </label>
                <label className="a-field">
                  <span>Precio tachado (€)</span>
                  <input name="compareAt" inputMode="decimal" defaultValue={euros(p?.compareAtCents)} />
                  <small>Si lo rellenas, aparece en rebajas.</small>
                </label>
              </div>
              <div className="a-form-row">
                <label className="a-field">
                  <span>Stock</span>
                  <input name="stock" type="number" min={0} defaultValue={p?.stock ?? ""} />
                  <small>Vacío = se hace por encargo, sin límite.</small>
                </label>
                <label className="a-field">
                  <span>Tirada (ediciones numeradas)</span>
                  <input name="edition" type="number" min={1} defaultValue={p?.edition ?? ""} />
                  <small>{p?.edition ? `Vendidas: ${p.editionsSold} de ${p.edition}.` : "Solo para ediciones limitadas."}</small>
                </label>
              </div>
            </div>
          </Card>
          <Card title="Derechos de la ilustración">
            <div className="a-form">
              <label className="a-field">
                <span>¿De dónde sale el diseño?</span>
                <select name="rights_source" defaultValue={p?.rights?.source ?? "unknown"}>
                  <option value="own">Propio (lo hemos creado nosotros)</option>
                  <option value="commissioned">Encargado a un artista, con cesión de derechos</option>
                  <option value="licensed">Con licencia del propietario</option>
                  <option value="customer">Idea del cliente (encargo)</option>
                  <option value="unknown">Sin comprobar</option>
                </select>
              </label>
              <label className="a-field">
                <span>Nota (artista, licencia, fecha…)</span>
                <input name="rights_note" defaultValue={p?.rights?.note ?? ""} />
              </label>
              <p className="a-small a-muted">Personajes o ilustraciones de otros sin permiso pueden acabar en reclamaciones y en el cierre de la cuenta de Stripe.</p>
            </div>
          </Card>
        </div>
        <div className="a-stack">
          <Card title="Publicación">
            <div className="a-form">
              <label className="a-field">
                <span>Estado</span>
                <select name="status" defaultValue={p?.status ?? "draft"}>
                  <option value="published">Publicado: se ve y se vende</option>
                  <option value="draft">Borrador: oculto</option>
                  <option value="archived">Archivado: oculto, conserva el historial</option>
                </select>
              </label>
              <label className="a-field">
                <span>Orden (menor primero)</span>
                <input name="sort" type="number" defaultValue={p?.sort ?? 0} />
              </label>
              <label className="a-check">
                <input type="checkbox" name="homeCarousel" defaultChecked={p?.homeCarousel} /> Mostrar en el slideshow de inicio (fotos grandes de arriba)
              </label>
              <label className="a-field">
                <span>Posición en el slideshow (opcional, menor primero)</span>
                <input name="homeCarouselPos" type="number" min={1} defaultValue={p?.homeCarouselPos ?? ""} />
                <small>Sin número, van después de los numerados, primero los últimos que marques.</small>
              </label>
            </div>
          </Card>
          <Card title="Organización">
            <div className="a-form">
              <label className="a-field">
                <span>Tipo</span>
                <select name="kind" defaultValue={p?.kind ?? "watch"}>
                  <option value="watch">Reloj</option>
                  <option value="strap">Correa</option>
                  <option value="storage">Estuche</option>
                </select>
              </label>
              <label className="a-field">
                <span>Colección</span>
                <select name="theme" defaultValue={p?.theme ?? ""}>
                  <option value="">Ninguna</option>
                  {themes.map((t) => (
                    <option key={t.slug} value={t.slug}>
                      {t.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="a-field">
                <span>Etiqueta</span>
                <select name="tag" defaultValue={p?.tag ?? ""}>
                  <option value="">Ninguna</option>
                  <option value="unique">Pieza única</option>
                  <option value="limited">Edición limitada</option>
                </select>
              </label>
              <label className="a-check">
                <input type="checkbox" name="badges" value="new" defaultChecked={p?.badges.includes("new")} /> Insignia «Nuevo»
              </label>
              <label className="a-check">
                <input type="checkbox" name="badges" value="signUp" defaultChecked={p?.badges.includes("signUp")} /> Insignia «Apúntate»
              </label>
              <label className="a-check">
                <input type="checkbox" name="forHer" defaultChecked={p?.forHer} /> En «Para ella»
              </label>
              <label className="a-check">
                <input type="checkbox" name="personalised" defaultChecked={p?.personalised} /> Personalizado (no admite devolución)
              </label>
            </div>
          </Card>
          <Card title="Base y IVA">
            <div className="a-form">
              <label className="a-field">
                <span>Reloj base</span>
                <select name="baseModel" defaultValue={p?.baseModel ?? ""}>
                  <option value="">—</option>
                  {Object.entries(MATERIALS).map(([value, m]) => (
                    <option key={value} value={value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="a-field">
                <span>Código de impuesto (Stripe Tax)</span>
                <select name="taxCode" defaultValue={p?.taxCode ?? ""}>
                  {TAX_CODES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </Card>
          <Card title="Dibujo provisional">
            <p className="a-small a-muted" style={{ marginBottom: 8 }}>
              Se dibuja mientras no hay fotos.
            </p>
            <div className="a-form">
              <select name="art_pattern" defaultValue={p?.art.pattern ?? "speedlines"}>
                {PATTERNS.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
              <div className="a-form-row">
                <input name="art_c1" type="color" defaultValue={p?.art.colors[0] ?? "#ffd23f"} aria-label="Color 1" />
                <input name="art_c2" type="color" defaultValue={p?.art.colors[1] ?? "#f16235"} aria-label="Color 2" />
                <input name="art_c3" type="color" defaultValue={p?.art.colors[2] ?? "#1a0f0a"} aria-label="Color 3" />
              </div>
              <div className="a-form-row">
                <select name="art_shape" defaultValue={p?.art.shape ?? ""} aria-label="Forma">
                  <option value="">Redonda</option>
                  <option value="octagon">Octogonal</option>
                </select>
                <select name="art_finish" defaultValue={p?.art.finish ?? "steel"} aria-label="Acabado">
                  <option value="steel">Acero</option>
                  <option value="gold">Oro</option>
                  <option value="black">Negro</option>
                  <option value="white">Blanco</option>
                </select>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </fieldset>
  );
  if (readOnly) return <div className="a-form">{fields}</div>;
  return (
    <ActionForm action={saveProduct} submit={p ? "Guardar cambios" : "Crear producto"}>
      {fields}
    </ActionForm>
  );
}
