// Catalog types and helpers. The products and collections themselves live in
// the database and are edited in the admin panel (/admin/products). Server code
// reads them with getCatalog() (src/lib/catalog-server.ts), client components
// with useCatalog() (src/components/catalog-provider.tsx). Checkout always
// recomputes prices on the server, never from the browser.

import type { Locale } from "@/i18n/config";
import { STORE } from "./store";

export type L = Record<Locale, string>;

export type ArtPattern = "speedlines" | "sakura" | "mecha" | "kawaii" | "enso" | "waves" | "cosmos";
export type CaseShape = "round" | "octagon";
export type CaseFinish = "steel" | "gold" | "black" | "white";

/** Placeholder artwork, drawn until real photos are added. */
export interface Art {
  pattern: ArtPattern;
  /** Highlight, mid tone, background. */
  colors: [string, string, string];
  shape?: CaseShape;
  finish?: CaseFinish;
}

export type ProductTag = "unique" | "limited";
export type Badge = "new" | "soldOut" | "signUp";
export type ProductKind = "watch" | "strap" | "storage";

export interface Product {
  slug: string;
  name: string;
  kind: ProductKind;
  /** Theme collection slug: shonen, anime, nature... */
  theme?: string;
  tag?: ProductTag;
  badges?: Badge[];
  forHer?: boolean;
  /** Euros. */
  price: number;
  /** Shown struck through; puts the product in the sale collection. */
  compareAt?: number;
  /** Pieces left; 0 shows "sold out". Undefined for made to order. */
  stock?: number;
  /** Numbered run size for limited editions. */
  edition?: number;
  tagline: L;
  description: L;
  /** Square photos; the first is the main shot. */
  photos?: string[];
  photoAlts?: (L | undefined)[];
  /** Wide photo for the home slideshow (photo 1); not part of `photos`. */
  heroPhoto?: string;
  art: Art;
  baseModel?: string;
  /** Personalised pieces can't be returned. */
  personalised?: boolean;
  /** Picked for the home page carousel: position (lower first), then when it was picked (ms). */
  homeCarousel?: boolean;
  homeCarouselPos?: number;
  homeCarouselAt?: number;
}

export type CollectionRule =
  | { type: "kind" | "not-kind" | "theme" | "tag"; value: string }
  | { type: "for-her" | "sale" }
  | { type: "manual"; slugs: string[] };

export interface Collection {
  slug: string;
  title: L;
  description: L;
  /** Picks the products in this collection. */
  rule: CollectionRule;
  art: Art;
  /** Banner photo; square images work for both the 6:1 banner and the 1:1 tile. */
  banner?: string;
}

/** Plain catalog data, as loaded from the database and sent to the browser. */
export interface CatalogData {
  products: Product[];
  collections: Collection[];
}

export function matchesRule(p: Product, rule: CollectionRule): boolean {
  switch (rule.type) {
    case "kind":
      return p.kind === rule.value;
    case "not-kind":
      return p.kind !== rule.value;
    case "theme":
      return p.theme === rule.value;
    case "tag":
      return p.tag === rule.value;
    case "for-her":
      return Boolean(p.forHer);
    case "sale":
      return Boolean(p.compareAt);
    case "manual":
      return rule.slugs.includes(p.slug);
  }
}

export type Catalog = ReturnType<typeof catalogFrom>;

/** Lookups over a loaded catalog. */
export function catalogFrom(data: CatalogData) {
  const { products, collections } = data;
  const find = (slug: string) => products.find((p) => p.slug === slug);
  const collection = (slug: string) => collections.find((c) => c.slug === slug);
  return {
    data,
    products,
    collections,
    find,
    collection,
    /** Theme collections, in order: the home carousel, the Collections menu and the theme filter. */
    themes: collections.filter((c) => c.rule.type === "theme").map((c) => c.slug),
    productsIn: (c: Collection) => products.filter((p) => matchesRule(p, c.rule)),
    themeCollection: (p: Product) => (p.theme ? collection(p.theme) : undefined),
    /** Straps offered under "Complete your set" on a watch's page. */
    addOnsFor: (p: Product) => (p.kind === "watch" ? products.filter((a) => a.kind === "strap") : []),
    /** Watches that look like this one: same theme first, then everything else. */
    relatedTo(p: Product, count = 8) {
      return products
        .filter((o) => o.slug !== p.slug && o.kind === p.kind)
        .sort((a, b) => Number(b.theme === p.theme) - Number(a.theme === p.theme))
        .slice(0, count);
    },
  };
}

export const isSoldOut = (p: Product) => p.stock === 0;

/** Formats euros: "149,00 €" in Spanish, "€149.00" in English. */
export function money(amount: number, lang: Locale): string {
  return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-IE", {
    style: "currency",
    currency: STORE.currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(amount);
}
