import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import type { MenuTile, NavItem } from "@/components/header";
import type { Catalog } from "./catalog";

function tile(catalog: Catalog, slug: string, lang: Locale, label?: string): MenuTile[] {
  const c = catalog.collection(slug);
  return c ? [{ label: label ?? c.title[lang], href: localePath(lang, `/collections/${slug}`), art: c.art, image: c.banner }] : [];
}

/** The main menu, with the image tiles shown in each mega menu. */
export function buildNav(catalog: Catalog, t: Dict, lang: Locale): NavItem[] {
  const p = (path: string) => localePath(lang, path);
  return [
    { key: "gifts", label: t.ui.nav.gifts, href: p("/collections/gifts"), highlight: true },
    {
      key: "watches",
      label: t.ui.nav.watches,
      href: p("/collections/all"),
      tiles: ["all", "unique-pieces", "limited-edition", "for-her"].flatMap((s) => tile(catalog, s, lang)),
    },
    {
      key: "collections",
      label: t.ui.nav.collections,
      href: p("/collections/all"),
      grid: true,
      tiles: [...catalog.themes.flatMap((s) => tile(catalog, s, lang)), ...tile(catalog, "gifts", lang)],
    },
    {
      key: "accessories",
      label: t.ui.nav.accessories,
      href: p("/collections/accessories"),
      tiles: [...tile(catalog, "straps", lang), ...tile(catalog, "storage", lang)],
    },
    { key: "bespoke", label: t.ui.nav.bespoke, href: p("/pages/bespoke") },
    { key: "blog", label: t.ui.nav.blog, href: p("/blog") },
  ];
}
