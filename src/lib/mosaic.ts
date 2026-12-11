import type { MosaicTile } from "@/components/blocks";
import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import { findCollection, findProduct } from "./catalog";

/** The seven mosaic tiles, shared by the home, collection, product and about pages. */
export function mosaicTiles(t: Dict, lang: Locale): MosaicTile[] {
  const m = t.mosaic;
  const c = (slug: string, label: string): MosaicTile => {
    const col = findCollection(slug)!;
    return { label, href: localePath(lang, `/collections/${slug}`), art: col.art, image: col.banner };
  };
  return [
    c("all", m.all),
    c("unique-pieces", m.unique),
    c("limited-edition", m.limited),
    c("shonen", m.shonen),
    c("storage", m.storage),
    c("straps", m.straps),
    { label: m.bespoke, href: localePath(lang, "/pages/bespoke"), art: findProduct("sakura-yume")!.art },
  ];
}
