import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { translations } from "@/db/schema";
import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { requirePermission } from "@/lib/admin/dal";
import { saveText } from "../actions";
import { ContentTabs } from "../tabs";

export const metadata: Metadata = { title: "Textos de la web" };

function flatten(obj: unknown, prefix = "", out: Record<string, string> = {}) {
  if (typeof obj === "string") out[prefix] = obj;
  else if (obj && typeof obj === "object") for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out);
  return out;
}

export default async function TextsPage({ searchParams }: { searchParams: Promise<{ q?: string; filter?: string }> }) {
  await requirePermission("content");
  const { q = "", filter = "" } = await searchParams;
  const base = { es: flatten(es), en: flatten(en) };
  const db = await getDb();
  const rows = await db.select().from(translations);
  const over = (l: string, k: string) => rows.find((r) => r.locale === l && r.key === k)?.value;
  const term = q.trim().toLowerCase();
  // The home page's texts are edited section by section in Marketing → Portada.
  const keys = Object.keys(base.es).filter((k) => {
    if (k.startsWith("home.")) return false;
    const esV = over("es", k) ?? base.es[k]!;
    const enV = over("en", k) ?? base.en[k] ?? "";
    if (filter === "edited" && !over("es", k) && !over("en", k)) return false;
    if (filter === "missing" && enV && enV !== esV) return false;
    return !term || k.toLowerCase().includes(term) || esV.toLowerCase().includes(term) || enV.toLowerCase().includes(term);
  });
  const shown = keys.slice(0, 60);

  return (
    <>
      <PageHead title="Contenido" sub="Cualquier texto de la web. Busca la frase que quieras cambiar; «Restaurar» vuelve al texto original." />
      <ContentTabs current="texts" />
      <p className="a-small a-muted" style={{ marginBottom: 10 }}>
        Los textos de la portada están en <Link href="/admin/marketing/homepage">Marketing → Portada</Link>, sección a sección.
      </p>
      <form className="a-filters">
        <input name="q" defaultValue={q} placeholder="Busca una frase o una clave" />
        <select name="filter" defaultValue={filter}>
          <option value="">Todos</option>
          <option value="edited">Cambiados</option>
          <option value="missing">Inglés igual o vacío</option>
        </select>
        <button className="a-btn">Buscar</button>
      </form>
      <p className="a-small a-muted" style={{ marginBottom: 10 }}>
        {keys.length} textos{keys.length > shown.length ? `; se muestran los ${shown.length} primeros: afina la búsqueda` : ""}.
      </p>
      <div className="a-stack">
        {shown.map((k) => {
          const edited = Boolean(over("es", k) || over("en", k));
          return (
            <ActionForm key={k} action={saveText} className="a-card a-form" buttonClass="a-btn a-btn-sm" submit="Guardar">
              <input type="hidden" name="key" value={k} />
              <input type="hidden" name="orig_es" value={base.es[k]} />
              <input type="hidden" name="orig_en" value={base.en[k] ?? ""} />
              <div className="a-small a-muted">
                {k} {edited && <Badge tone="teal">Cambiado</Badge>}
              </div>
              <div className="a-form-row">
                <textarea name="es" rows={2} defaultValue={over("es", k) ?? base.es[k]} aria-label="Español" />
                <textarea name="en" rows={2} defaultValue={over("en", k) ?? base.en[k] ?? ""} aria-label="Inglés" />
              </div>
              {edited && (
                <label className="a-check a-small">
                  <input type="checkbox" name="reset" value="1" /> Restaurar el texto original al guardar
                </label>
              )}
            </ActionForm>
          );
        })}
      </div>
    </>
  );
}
