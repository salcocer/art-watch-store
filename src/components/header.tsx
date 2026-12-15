"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { localePath, LOCALES, switchLocalePath } from "@/i18n/config";
import { store, useStore } from "@/lib/cart";
import type { Art } from "@/lib/catalog";
import type { Slot } from "@/lib/images";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";
import { Media } from "./media";

export interface MenuTile {
  label: string;
  href: string;
  art: Art;
  image?: string;
}

export interface NavItem {
  key: string;
  label: string;
  href: string;
  tiles?: MenuTile[];
  /** Six-column grid of smaller tiles instead of four wide ones. */
  grid?: boolean;
  highlight?: boolean;
}

export function Header({ nav }: { nav: NavItem[] }) {
  const { lang, ui } = useI18n();
  const pathname = usePathname();
  const { lines } = useStore();
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const [open, setOpen] = useState<string | null>(null);
  const [drawer, setDrawer] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const home = pathname === "/" || pathname === `/${lang}`;
  const overlay = home && !open && !drawer;
  const homeHref = localePath(lang, "/");

  // Close menus when the page changes.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(null);
    setDrawer(false);
  }

  useEffect(() => {
    if (!drawer) return;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  const enter = (key: string | null) => {
    clearTimeout(closeTimer.current);
    setOpen(key);
  };
  const leave = () => {
    closeTimer.current = setTimeout(() => setOpen(null), 120);
  };
  const active = nav.find((n) => n.key === open);

  return (
    <header className={`header${overlay ? " header-overlay" : ""}${home ? " header-home" : ""}`} onMouseLeave={leave}>
      <div className="header-bar">
        <button className="icon-btn header-burger" onClick={() => setDrawer(true)} aria-label={ui.nav.menu} aria-expanded={drawer}>
          <Icon name="menu" size={22} />
        </button>
        <Link href={homeHref} className="logo" aria-label="Nanudi">
          NANUDI
        </Link>
        <nav className="nav" aria-label="Main">
          <ul>
            {nav.map((item) => (
              <li key={item.key} onMouseEnter={() => enter(item.tiles ? item.key : null)} onFocus={() => enter(item.tiles ? item.key : null)}>
                <Link
                  href={item.href}
                  className={`nav-link${item.tiles ? " has-menu" : ""}${item.highlight ? " nav-gift" : ""}${open === item.key ? " is-open" : ""}`}
                  aria-current={pathname === item.href ? "page" : undefined}
                  aria-haspopup={item.tiles ? "true" : undefined}
                  aria-expanded={item.tiles ? open === item.key : undefined}
                >
                  {item.label}
                  {item.highlight && <GiftRibbon />}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="header-icons">
          <button className="icon-btn" onClick={store.openSearch} aria-label={ui.nav.search}>
            <Icon name="search" />
          </button>
          <div className="lang-switch" aria-label={ui.nav.language}>
            {LOCALES.map((l) => (
              <Link key={l} href={switchLocalePath(pathname, l)} aria-current={l === lang ? "true" : undefined} hrefLang={l} lang={l}>
                {l.toUpperCase()}
              </Link>
            ))}
          </div>
          <button className="icon-btn cart-btn" onClick={store.openCart} aria-label={`${ui.nav.cart} (${count})`}>
            <Icon name="bag" />
            {count > 0 && <span className="cart-count">{count}</span>}
          </button>
        </div>
      </div>

      {active?.tiles?.length ? (
        <div className="mega" onMouseEnter={() => enter(active.key)}>
          <div className={`mega-inner${active.grid ? " mega-grid" : ""}`}>
            {active.tiles.map((tile, i) => (
              <Link key={tile.href + i} href={tile.href} className="mega-tile" onClick={() => setOpen(null)}>
                <Media
                  slot={(active.grid ? "menuGrid" : "menu") as Slot}
                  src={tile.image}
                  art={tile.art}
                  alt=""
                  id={`mega-${active.key}-${i}`}
                  sizes={active.grid ? "16vw" : "25vw"}
                />
                <span>{tile.label}</span>
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <div className={`drawer-root drawer-left${drawer ? " is-open" : ""}`} aria-hidden={!drawer}>
        <div className="drawer-scrim" onClick={() => setDrawer(false)} />
        <aside className="drawer" role="dialog" aria-modal="true" aria-label={ui.nav.menu} inert={!drawer}>
          <div className="drawer-head">
            <span className="logo">NANUDI</span>
            <button className="icon-btn" onClick={() => setDrawer(false)} aria-label={ui.nav.close}>
              <Icon name="close" />
            </button>
          </div>
          <ul className="mobile-nav">
            {nav.map((item) => (
              <li key={item.key}>
                {item.tiles ? (
                  <>
                    <button
                      className={`mobile-nav-link${item.highlight ? " nav-gift" : ""}`}
                      onClick={() => setExpanded(expanded === item.key ? null : item.key)}
                      aria-expanded={expanded === item.key}
                    >
                      {item.label}
                      <Icon name="chevronDown" size={18} className={expanded === item.key ? "rot" : undefined} />
                    </button>
                    {expanded === item.key && (
                      <ul className="mobile-sub">
                        {item.tiles.map((tile) => (
                          <li key={tile.href}>
                            <Link href={tile.href}>{tile.label}</Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                ) : (
                  <Link href={item.href} className={`mobile-nav-link${item.highlight ? " nav-gift" : ""}`}>
                    {item.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
          <div className="mobile-lang">
            <Icon name="globe" size={18} />
            {LOCALES.map((l) => (
              <Link key={l} href={switchLocalePath(pathname, l)} aria-current={l === lang ? "true" : undefined}>
                {l === "es" ? "Español" : "English"}
              </Link>
            ))}
          </div>
        </aside>
      </div>
    </header>
  );
}

/** The little ribbon under "Gift Season". */
function GiftRibbon() {
  return (
    <svg className="gift-ribbon" viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden="true">
      <path d="M2 6 Q 20 2 40 6 T 70 5 T 98 4" fill="none" stroke="#d4a017" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M62 4 l4 -3 l1 4 l4 1 l-4 2 l-1 3 l-2 -3" fill="#f16235" />
    </svg>
  );
}
