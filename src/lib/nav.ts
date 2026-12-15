import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import type { MenuTile, NavItem } from "@/components/header";
import type { Catalog } from "./catalog";

function tile(catalog: Catalog, slug: string, lang: Locale, label?: string): MenuTile[] {
  const c = catalog.collection(slug);
  return c ? [{ label: label ?? c.title[lang], href: localePath(lang, `/collections/${slug}`), art: c.art, image: c.banner }] : [];
}

/**
 * Collections the site links to by address (menu, footer, home page, tags). The admin
 * panel won't delete them or change their address, and won't hide "all".
 */
export const LINKED_COLLECTIONS: Record<string, string> = {
  all: "la tienda entera: menú, pie de página, carrito y página de gracias",
  accessories: "el menú Accesorios",
  straps: "el menú Accesorios y el pie de página",
  storage: "el menú Accesorios y el pie de página",
  "for-her": "el banner «Para ella» de la portada",
  gifts: "los productos en rebajas",
  "unique-pieces": "la etiqueta «Pieza única» y el mosaico",
  "limited-edition": "la etiqueta «Edición limitada», el blog y el mosaico",
};

// Collections kept off the menu and the home page. They still exist and keep their own pages.
export const HIDDEN_COLLECTIONS = ["gifts"];
// Theme collections that always go at the end of the menu and the home page.
const SHOWN_LAST = ["minimal"];

/** Theme collections to show in the menu and on the home page, in display order. */
export function shownThemes(catalog: Catalog) {
  const shown = catalog.themes.filter((s) => !HIDDEN_COLLECTIONS.includes(s));
  return [...shown.filter((s) => !SHOWN_LAST.includes(s)), ...shown.filter((s) => SHOWN_LAST.includes(s))];
}

/** The main menu, with the image tiles shown in each mega menu. */
export function buildNav(catalog: Catalog, t: Dict, lang: Locale): NavItem[] {
  const p = (path: string) => localePath(lang, path);
  // An item whose collections are all hidden has no menu to open: it's a plain link.
  const menu = (tiles: MenuTile[]) => (tiles.length ? tiles : undefined);
  return [
    { key: "home", label: t.ui.nav.home, href: p("/") },
    {
      key: "collections",
      label: t.ui.nav.collections,
      href: p("/collections/all"),
      grid: true,
      tiles: menu(shownThemes(catalog).flatMap((s) => tile(catalog, s, lang))),
    },
    {
      key: "accessories",
      label: t.ui.nav.accessories,
      href: p("/collections/accessories"),
      tiles: menu([...tile(catalog, "straps", lang), ...tile(catalog, "storage", lang)]),
    },
    { key: "bespoke", label: t.ui.nav.bespoke, href: p("/pages/bespoke") },
    { key: "blog", label: t.ui.nav.blog, href: p("/blog") },
  ];
}
