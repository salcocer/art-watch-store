import { and, asc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { getHomepage, getHomeSections } from "@/lib/catalog-server";
import { SECTIONS, type HomeItem, type SectionKey } from "@/lib/home-sections";
import { saveHomeSection } from "../actions";
import { MarketingTabs } from "../tabs";
import { HeroImage } from "./hero-image";
import { SectionImage } from "./section-image";

export const metadata: Metadata = { title: "Portada" };

type L = { es: string; en: string };

/** The same text in Spanish and English, side by side. */
function Both({ name, label, value, long }: { name: string; label: string; value: L; long?: boolean }) {
  return (
    <div className="a-field">
      <span>{label}</span>
      <div className="a-form-row">
        {long ? (
          <>
            <textarea name={`${name}_es`} rows={3} defaultValue={value.es} aria-label={`${label} (español)`} placeholder="Español" />
            <textarea name={`${name}_en`} rows={3} defaultValue={value.en} aria-label={`${label} (inglés)`} placeholder="English" />
          </>
        ) : (
          <>
            <input name={`${name}_es`} defaultValue={value.es} aria-label={`${label} (español)`} placeholder="Español" />
            <input name={`${name}_en`} defaultValue={value.en} aria-label={`${label} (inglés)`} placeholder="English" />
          </>
        )}
      </div>
    </div>
  );
}

function Href({ name, value }: { name: string; value: string }) {
  return (
    <label className="a-field">
      <span>Enlace (una página de la web, empieza por /)</span>
      <input name={name} defaultValue={value} placeholder="/collections/anime" />
    </label>
  );
}

function Visible({ checked, name = "visible", label = "Mostrar esta sección en la web" }: { checked: boolean; name?: string; label?: string }) {
  return (
    <label className="a-check">
      <input type="checkbox" name={name} defaultChecked={checked} /> {label}
    </label>
  );
}

/** A section's form: which section it is, the visible switch, then its fields. */
function SectionForm({ section, visible, children }: { section: SectionKey; visible: boolean; children?: React.ReactNode }) {
  return (
    <ActionForm action={saveHomeSection} submit="Guardar sección">
      <input type="hidden" name="section" value={section} />
      <Visible checked={visible} />
      {children}
    </ActionForm>
  );
}

/** Cards and photo-and-text blocks: one box per item, each can be hidden on its own. */
function Items({ section, items, slot, longText }: { section: "cards" | "splits"; items: HomeItem[]; slot: "card" | "split"; longText?: boolean }) {
  return (
    <div className={`a-grid ${section === "cards" ? "a-grid-3" : "a-grid-2"}`}>
      {items.map((item, i) => (
        <Card key={i} title={`${section === "cards" ? "Tarjeta" : "Bloque"} ${i + 1}`}>
          <div className="a-form">
            <Visible checked={item.visible} name={`i${i}_visible`} label="Mostrar" />
            <SectionImage path={`${section}.${i}`} image={item.image} slot={slot} />
            <Both name={`i${i}_title`} label="Título" value={item.title} />
            <Both name={`i${i}_text`} label={longText ? "Texto" : "Subtítulo"} value={item.text} long={longText} />
            <Both name={`i${i}_cta`} label="Botón (vacío: sin botón)" value={item.cta} />
            <Href name={`i${i}_href`} value={item.href} />
          </div>
        </Card>
      ))}
    </div>
  );
}

export default async function HomepageEditor() {
  await requirePermission("marketing");
  const db = await getDb();
  const [home, s, list, picked] = await Promise.all([
    getHomepage(),
    getHomeSections(),
    db.select({ slug: products.slug, name: products.name, stock: products.stock }).from(products).where(eq(products.status, "published")).orderBy(asc(products.name)),
    db.select({ name: products.name }).from(products).where(and(eq(products.homeCarousel, true), eq(products.status, "published"))),
  ]);
  const shown = SECTIONS.filter((x) => s[x.key].visible).length;

  const body: Record<SectionKey, React.ReactNode> = {
    hero: (
      <>
        {picked.length > 0 && (
          <Notice>
            Ahora mismo el slideshow muestra {picked.length === 1 ? "el reloj" : `los ${picked.length} relojes`} marcados con «Mostrar en el slideshow de inicio» (
            {picked.map((p) => p.name).join(", ")}). Estas diapositivas solo se ven si no hay ninguno marcado.
          </Notice>
        )}
        <div className="a-grid a-grid-3">
          {home.hero.map((h, i) => (
            <Card key={i} title={`Foto de la diapositiva ${i + 1}`}>
              <HeroImage index={i} image={h.image} />
            </Card>
          ))}
        </div>
        <SectionForm section="hero" visible={s.hero.visible}>
          <div className="a-grid a-grid-3">
            {home.hero.map((h, i) => (
              <Card key={i} title={`Diapositiva ${i + 1}`}>
                <div className="a-form">
                  <Both name={`h${i}_eyebrow`} label="Antetítulo" value={h.eyebrow} />
                  <Both name={`h${i}_title`} label="Título" value={h.title} />
                  <Both name={`h${i}_cta`} label="Botón" value={h.cta} />
                  <Href name={`h${i}_href`} value={h.href} />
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
        </SectionForm>
      </>
    ),
    collections: (
      <SectionForm section="collections" visible={s.collections.visible}>
        <Both name="title" label="Título" value={s.collections.title} />
        <Both name="sub" label="Subtítulo" value={s.collections.sub} />
        <Both name="allSub" label="Texto de la tarjeta «Todos los relojes»" value={s.collections.allSub} />
        <p className="a-small a-muted">
          Las tarjetas son las colecciones visibles en el menú; su foto y su texto se cambian en <Link href="/admin/collections">Colecciones</Link>.
        </p>
      </SectionForm>
    ),
    forHer: (
      <SectionForm section="forHer" visible={s.forHer.visible}>
        <SectionImage path="forHer" image={s.forHer.image} slot="banner" />
        <Both name="title" label="Título" value={s.forHer.title} />
        <Both name="sub" label="Texto" value={s.forHer.sub} />
        <Both name="cta" label="Botón (vacío: sin botón)" value={s.forHer.cta} />
        <Href name="href" value={s.forHer.href} />
      </SectionForm>
    ),
    cards: (
      <SectionForm section="cards" visible={s.cards.visible}>
        <Items section="cards" items={s.cards.items} slot="card" />
      </SectionForm>
    ),
    splits: (
      <SectionForm section="splits" visible={s.splits.visible}>
        <Items section="splits" items={s.splits.items} slot="split" longText />
      </SectionForm>
    ),
    favorites: (
      <SectionForm section="favorites" visible={s.favorites.visible}>
        <Both name="title" label="Título" value={s.favorites.title} />
        <Both name="sub" label="Subtítulo" value={s.favorites.sub} />
        <div className="a-field">
          <span>Relojes del carrusel</span>
          <div style={{ maxHeight: 260, overflowY: "auto" }}>
            {list.map((p) => (
              <label key={p.slug} className="a-check a-small">
                <input type="checkbox" name="favorites" value={p.slug} defaultChecked={home.favorites.includes(p.slug)} /> {p.name}
                {p.stock === 0 ? " (agotado)" : ""}
              </label>
            ))}
          </div>
        </div>
      </SectionForm>
    ),
    featured: (
      <SectionForm section="featured" visible={s.featured.visible}>
        <label className="a-field">
          <span>Reloj</span>
          <select name="featured" defaultValue={home.featured}>
            {list.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
                {p.stock === 0 ? " (agotado)" : ""}
              </option>
            ))}
          </select>
        </label>
        <Both name="tag" label="Etiqueta sobre el nombre (vacío: sin etiqueta)" value={s.featured.tag} />
        <SectionImage path="featured" image={s.featured.image} slot="featured" fallback="Sin foto: se ve el reloj dibujado." />
      </SectionForm>
    ),
    statement: (
      <SectionForm section="statement" visible={s.statement.visible}>
        <SectionImage path="statement" image={s.statement.image} slot="split" />
        <Both name="kicker" label="Texto pequeño de arriba" value={s.statement.kicker} />
        {s.statement.lines.map((line, i) => (
          <Both key={i} name={`line${i}`} label={`Frase, línea ${i + 1}${i === 1 ? " (resaltada en naranja)" : ""}`} value={line} />
        ))}
        <Both name="text" label="Texto" value={s.statement.text} long />
        <Both name="cta" label="Botón (vacío: sin botón)" value={s.statement.cta} />
        <Href name="href" value={s.statement.href} />
      </SectionForm>
    ),
    mosaic: (
      <SectionForm section="mosaic" visible={s.mosaic.visible}>
        <Both name="title" label="Título" value={s.mosaic.title} />
        <Both name="sub" label="Subtítulo" value={s.mosaic.sub} />
        <p className="a-small a-muted">
          Siete fotos en tres filas (¼ ½ ¼, ¾ ¼, ½ ½). Sin foto propia, una foto muestra el banner de su colección. Estos cambios son solo para la portada: el mosaico de las
          páginas de colección y producto sigue igual.
        </p>
        <div className="a-grid a-grid-3">
          {s.mosaic.tiles.map((tile, i) => (
            <Card key={i} title={`Foto ${i + 1}`}>
              <div className="a-form">
                <SectionImage path={`mosaic.${i}`} image={tile.image} slot="mosaic" fallback="Sin foto propia: se ve el banner de la colección." />
                <Both name={`t${i}_label`} label="Etiqueta" value={tile.label} />
                <Href name={`t${i}_href`} value={tile.href} />
              </div>
            </Card>
          ))}
        </div>
      </SectionForm>
    ),
    trust: (
      <SectionForm section="trust" visible={s.trust.visible}>
        <p className="a-small a-muted">
          Estas cajas también salen en otras páginas, así que sus textos se cambian en{" "}
          <Link href="/admin/content/texts?q=trust">Contenido → Textos</Link>.
        </p>
      </SectionForm>
    ),
  };

  return (
    <>
      <PageHead title="Marketing" sub="La portada de la web, sección a sección: muéstrala u ocúltala y cambia sus textos, enlaces y fotos." />
      <MarketingTabs current="homepage" />
      <p className="a-small a-muted" style={{ marginBottom: 10 }}>
        {shown} de {SECTIONS.length} secciones visibles, en este orden de arriba abajo. Cada sección se guarda con su propio botón; las fotos se guardan al subirlas.
      </p>
      <div className="a-stack">
        {SECTIONS.map((x, i) => (
          <details key={x.key} className="a-card a-section">
            <summary>
              <strong>
                {i + 1}. {x.name}
              </strong>{" "}
              {s[x.key].visible ? <Badge tone="teal">Visible</Badge> : <Badge>Oculta</Badge>}
              <span className="a-small a-muted">{x.hint}</span>
            </summary>
            <div className="a-stack a-section-body">{body[x.key]}</div>
          </details>
        ))}
      </div>
    </>
  );
}

