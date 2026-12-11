import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import type { MenuTile, NavItem } from "@/components/header";
import { findCollection, THEMES } from "./catalog";

function tile(slug: string, lang: Locale, label?: string): MenuTile {
  const c = findCollection(slug)!;
  return { label: label ?? c.title[lang], href: localePath(lang, `/collections/${slug}`), art: c.art, image: c.banner };
}

/** The main menu, with the image tiles shown in each mega menu. */
export function buildNav(t: Dict, lang: Locale): NavItem[] {
  const p = (path: string) => localePath(lang, path);
  return [
    { key: "gifts", label: t.ui.nav.gifts, href: p("/collections/gifts"), highlight: true },
    {
      key: "watches",
      label: t.ui.nav.watches,
      href: p("/collections/all"),
      tiles: ["all", "unique-pieces", "limited-edition", "for-her"].map((s) => tile(s, lang)),
    },
    {
      key: "collections",
      label: t.ui.nav.collections,
      href: p("/collections/all"),
      grid: true,
      tiles: [...THEMES.map((s) => tile(s, lang)), tile("gifts", lang)],
    },
    {
      key: "accessories",
      label: t.ui.nav.accessories,
      href: p("/collections/accessories"),
      tiles: [tile("straps", lang), tile("storage", lang)],
    },
    { key: "bespoke", label: t.ui.nav.bespoke, href: p("/pages/bespoke") },
    { key: "blog", label: t.ui.nav.blog, href: p("/blog") },
  ];
}
