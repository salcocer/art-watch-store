import type { Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";

// The home page, section by section, as edited in Admin → Marketing → Portada.
// Each section can be hidden, and its texts, links and photos changed.
//
// Defaults come from the dictionaries (src/i18n/es.ts and en.ts, with any text
// overrides applied). The settings row ("home-sections") keeps only the sections
// someone has saved; the rest keep following the dictionaries.

type L = Record<Locale, string>;

/** A card or a photo-and-text block. For cards `text` is the line under the title. */
export interface HomeItem {
  visible: boolean;
  title: L;
  text: L;
  cta: L;
  href: string;
  image?: string;
}

export interface HomeSections {
  /** The slideshow. Its slides are in HomepageSettings (and products ticked for it). */
  hero: { visible: boolean };
  /** Collection tiles. Their photos are the collection banners (Admin → Colecciones). */
  collections: { visible: boolean; title: L; sub: L; allSub: L };
  forHer: { visible: boolean; title: L; sub: L; cta: L; href: string; image?: string };
  cards: { visible: boolean; items: HomeItem[] };
  splits: { visible: boolean; items: HomeItem[] };
  /** Product carousel. The products are in HomepageSettings.favorites. */
  favorites: { visible: boolean; title: L; sub: L };
  /** One product. Which one is HomepageSettings.featured; `image` is the photo beside it. */
  featured: { visible: boolean; tag: L; image?: string };
  statement: { visible: boolean; kicker: L; lines: L[]; text: L; cta: L; href: string; image?: string };
  /** Seven tiles in a fixed layout. Without an image a tile shows its collection's banner. */
  mosaic: { visible: boolean; title: L; sub: L; tiles: { label: L; href: string; image?: string }[] };
  /** The four promises (checked one by one, returns, shipping, support). Texts in Contenido → Textos. */
  trust: { visible: boolean };
}

export type SectionKey = keyof HomeSections;

/** Sections in the order they appear on the page, with their name in the admin. */
export const SECTIONS: { key: SectionKey; name: string; hint: string }[] = [
  { key: "hero", name: "Diapositivas", hint: "El slideshow a pantalla completa del principio." },
  { key: "collections", name: "Carrusel de colecciones", hint: "Una tarjeta por colección visible." },
  { key: "forHer", name: "Banner «Para ella»", hint: "Foto a todo lo ancho con título y botón." },
  { key: "cards", name: "Tres tarjetas", hint: "Tres tarjetas verticales con foto, título y botón." },
  { key: "splits", name: "Bloques de foto y texto", hint: "Mitad foto, mitad texto, alternando el lado." },
  { key: "favorites", name: "Carrusel de favoritos", hint: "Los relojes que elijas, en un carrusel." },
  { key: "featured", name: "Reloj destacado", hint: "Un reloj grande con su precio y una foto al lado." },
  { key: "statement", name: "Frase «Arte en tu muñeca»", hint: "Foto y un panel azul con una frase grande." },
  { key: "mosaic", name: "Mosaico", hint: "Siete fotos enlazadas, en tres filas." },
  { key: "trust", name: "Garantías", hint: "Las cuatro cajas del final: revisado uno a uno, devoluciones, envío y atención." },
];

const MOSAIC_HREFS = [
  "/collections/all",
  "/collections/unique-pieces",
  "/collections/limited-edition",
  "/collections/anime",
  "/collections/storage",
  "/collections/straps",
  "/pages/bespoke",
];

/** The page as the dictionaries describe it, everything visible. */
export function defaultHomeSections(es: Dict, en: Dict): HomeSections {
  const both = (pick: (d: Dict) => string): L => ({ es: pick(es), en: pick(en) });
  const m = (d: Dict) => d.mosaic;
  const mosaicLabels: ((d: Dict) => string)[] = [
    (d) => m(d).all,
    (d) => m(d).unique,
    (d) => m(d).limited,
    (d) => m(d).anime,
    (d) => m(d).storage,
    (d) => m(d).straps,
    (d) => m(d).bespoke,
  ];
  return {
    hero: { visible: true },
    collections: {
      visible: true,
      title: both((d) => d.home.collections.title),
      sub: both((d) => d.home.collections.sub),
      allSub: both((d) => d.home.collections.allSub),
    },
    forHer: {
      visible: true,
      title: both((d) => d.home.forHer.title),
      sub: both((d) => d.home.forHer.sub),
      cta: both((d) => d.home.forHer.cta),
      href: "/collections/for-her",
    },
    cards: {
      visible: true,
      items: es.home.cards.map((card, i) => ({
        visible: true,
        title: both((d) => d.home.cards[i]!.title),
        text: both((d) => d.home.cards[i]!.sub),
        cta: both((d) => d.home.cards[i]!.cta),
        href: card.href,
      })),
    },
    splits: {
      visible: true,
      items: es.home.splits.map((split, i) => ({
        visible: true,
        title: both((d) => d.home.splits[i]!.title),
        text: both((d) => d.home.splits[i]!.text),
        cta: both((d) => d.home.splits[i]!.cta),
        href: split.href,
      })),
    },
    favorites: { visible: true, title: both((d) => d.home.favorites.title), sub: both((d) => d.home.favorites.sub) },
    featured: { visible: true, tag: both((d) => d.ui.tags.limited) },
    statement: {
      visible: true,
      kicker: both((d) => d.home.statement.kicker),
      lines: es.home.statement.lines.map((_, i) => both((d) => d.home.statement.lines[i]!)),
      text: both((d) => d.home.statement.text),
      cta: both((d) => d.home.statement.cta),
      href: "/pages/about",
    },
    mosaic: {
      visible: true,
      title: both((d) => d.home.mosaic.title),
      sub: both((d) => d.home.mosaic.sub),
      tiles: mosaicLabels.map((label, i) => ({ label: both(label), href: MOSAIC_HREFS[i]! })),
    },
    trust: { visible: true },
  };
}

/**
 * Lays saved values over the defaults. Only what the defaults have survives,
 * with the same types (plus optional photo addresses), and lists keep the
 * default length, so a saved row from an older layout can't break the page.
 */
function merge(def: unknown, saved: unknown): unknown {
  if (saved === undefined || saved === null) return def;
  if (Array.isArray(def)) return Array.isArray(saved) ? def.map((d, i) => merge(d, saved[i])) : def;
  if (def && typeof def === "object") {
    if (typeof saved !== "object" || Array.isArray(saved)) return def;
    const out: Record<string, unknown> = { ...(def as Record<string, unknown>) };
    for (const [k, v] of Object.entries(saved as Record<string, unknown>)) {
      const d = (def as Record<string, unknown>)[k];
      if (d !== undefined) out[k] = merge(d, v);
      else if (k === "image" && typeof v === "string" && v) out[k] = v;
    }
    return out;
  }
  return typeof saved === typeof def ? saved : def;
}

export function mergeHomeSections(defaults: HomeSections, saved: unknown): HomeSections {
  return merge(defaults, saved) as HomeSections;
}
