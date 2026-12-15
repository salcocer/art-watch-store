import type { MosaicTile } from "@/components/blocks";
import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import type { Catalog } from "./catalog";

/** The seven mosaic tiles, shared by the home, collection, product and about pages. */
export function mosaicTiles(catalog: Catalog, t: Dict, lang: Locale): MosaicTile[] {
  const m = t.mosaic;
  const c = (slug: string, label: string): MosaicTile => {
    const col = catalog.collection(slug);
    // A hidden or deleted collection has no page: its tile is left out rather than lead nowhere.
    return { label, href: localePath(lang, `/collections/${slug}`), art: col?.art ?? catalog.products[0]!.art, image: col?.banner, hidden: !col };
  };
  return [
    c("all", m.all),
    c("unique-pieces", m.unique),
    c("limited-edition", m.limited),
    c("anime", m.anime),
    c("storage", m.storage),
    c("straps", m.straps),
    { label: m.bespoke, href: localePath(lang, "/pages/bespoke"), art: (catalog.find("satori") ?? catalog.products[0]!).art },
  ];
}
