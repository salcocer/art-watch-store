"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { fmt, localePath, type Locale } from "@/i18n/config";
import { store, useStore } from "@/lib/cart";
import { money, type Product } from "@/lib/catalog";
import { searchProducts } from "@/lib/search";
import { useCatalog } from "./catalog-provider";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";
import { ProductThumb } from "./product-thumb";

export function SearchModal() {
  const { lang, ui } = useI18n();
  const catalog = useCatalog();
  const { searchOpen, recent } = useStore();
  const [q, setQ] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!searchOpen) return;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && store.closeSearch();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [searchOpen]);

  if (!searchOpen) return null;

  const term = q.trim();
  const results = term ? searchProducts(catalog, term, lang).slice(0, 8) : [];
  const suggestions = term
    ? catalog.collections.filter((c) => c.title[lang].toLowerCase().includes(term.toLowerCase()) || c.slug.includes(term.toLowerCase())).slice(0, 6)
    : [];
  const recentProducts = recent.map(catalog.find).filter((p): p is Product => Boolean(p)).slice(0, 4);
  const popular = catalog.products.filter((p) => p.kind === "watch").slice(0, 4);
  const go = (href: string) => {
    store.closeSearch();
    router.push(href);
  };

  return (
    <div className="search-root">
      <div className="search-scrim" onClick={store.closeSearch} />
      <div className="search-panel" role="dialog" aria-modal="true" aria-label={ui.nav.search}>
        <form
          className="search-bar"
          onSubmit={(e) => {
            e.preventDefault();
            if (term) go(`${localePath(lang, "/search")}?q=${encodeURIComponent(term)}`);
          }}
        >
          <Icon name="search" size={18} />
          <input ref={input} type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={ui.search.placeholder} aria-label={ui.search.placeholder} />
          {q && (
            <button type="button" className="link-btn" onClick={() => setQ("")}>
              {ui.search.clear}
            </button>
          )}
          <button type="button" className="icon-btn" onClick={store.closeSearch} aria-label={ui.search.close}>
            <Icon name="close" size={18} />
          </button>
        </form>

        <div className="search-body">
          {!term && (
            <>
              {recentProducts.length > 0 && (
                <section>
                  <div className="search-head">
                    <h3>{ui.search.recent}</h3>
                    <button className="link-btn caps" onClick={store.clearRecent}>
                      {ui.search.clear}
                    </button>
                  </div>
                  <ThumbGrid products={recentProducts} onPick={go} lang={lang} />
                </section>
              )}
              <section>
                <div className="search-head">
                  <h3>{ui.search.popular}</h3>
                </div>
                <ThumbGrid products={popular} onPick={go} lang={lang} />
              </section>
            </>
          )}

          {term && (
            <>
              {suggestions.length > 0 && (
                <div className="chips search-chips">
                  {suggestions.map((c) => (
                    <button key={c.slug} onClick={() => go(localePath(lang, `/collections/${c.slug}`))}>
                      {c.title[lang]}
                    </button>
                  ))}
                </div>
              )}
              <section>
                <div className="search-head">
                  <h3>{ui.search.products}</h3>
                </div>
                {results.length ? <ThumbGrid products={results} onPick={go} lang={lang} /> : <p className="muted">{fmt(ui.search.none, { q: term })}</p>}
              </section>
              {results.length > 0 && (
                <Link className="btn btn-navy search-all" href={`${localePath(lang, "/search")}?q=${encodeURIComponent(term)}`} onClick={store.closeSearch}>
                  {ui.search.viewAll}
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function ThumbGrid({ products, onPick, lang }: { products: Product[]; onPick: (href: string) => void; lang: Locale }) {
  return (
    <ul className="thumb-grid">
      {products.map((p) => (
        <li key={p.slug}>
          <button onClick={() => onPick(localePath(lang, `/products/${p.slug}`))}>
            <ProductThumb product={p} id={`search-${p.slug}`} />
            <span className="thumb-name">{p.name}</span>
            <span className="thumb-price">
              {p.compareAt && <s>{money(p.compareAt, lang)}</s>} {money(p.price, lang)}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
