import Link from "next/link";
import { Mosaic, SectionHead, Split, TrustBar } from "@/components/blocks";
import { Carousel } from "@/components/carousel";
import { HeroSlideshow } from "@/components/hero-slideshow";
import { Media } from "@/components/media";
import { ProductCard } from "@/components/product-card";
import { ProductThumb } from "@/components/product-thumb";
import { localePath, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import type { Dict } from "@/i18n/es";
import { money, type Art } from "@/lib/catalog";
import { getCatalog, getHomepage } from "@/lib/catalog-server";
import { mosaicTiles } from "@/lib/mosaic";
import { shownThemes } from "@/lib/nav";

// Drawn art for hero slides without a photo or a product.
const HERO_ART: Art[] = [
  { pattern: "speedlines", colors: ["#ffd23f", "#f16235", "#1a0f0a"], shape: "octagon", finish: "black" },
  { pattern: "cosmos", colors: ["#ffd23f", "#40bec1", "#124370"], shape: "octagon", finish: "gold" },
  { pattern: "sakura", colors: ["#ffe3ec", "#f16235", "#1b2a4a"], finish: "steel" },
];
const SPLIT_ART: Art[] = [
  { pattern: "mecha", colors: ["#f16235", "#2f7a3a", "#12351c"] },
  { pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#8fd3f4"] },
  { pattern: "speedlines", colors: ["#fff1d6", "#f16235", "#3a2a1a"], shape: "octagon" },
];

export default async function Home() {
  const [{ lang, t }, catalog, home] = await Promise.all([getDict(), getCatalog(), getHomepage()]);
  const h = t.home;
  const p = (path: string) => localePath(lang, path);
  // Published products ticked "Mostrar en el slideshow de inicio": by position, then most recently picked.
  const picked = catalog.products
    .filter((x) => x.homeCarousel)
    .sort((a, b) => (a.homeCarouselPos ?? Infinity) - (b.homeCarouselPos ?? Infinity) || (b.homeCarouselAt ?? 0) - (a.homeCarouselAt ?? 0));
  const featured = catalog.find(home.featured) ?? catalog.products.find((x) => x.kind === "watch")!;
  const art = (slug: string) => (catalog.collection(slug) ?? catalog.collections[0]!).art;
  // One slide per picked product, with its photo 1. With none picked, the slides from Marketing → Homepage.
  const productSlides = picked.map((x) => ({
    eyebrow: (x.theme && catalog.collection(x.theme)?.title[lang]) || "Nanudi",
    title: x.name,
    cta: lang === "es" ? "Descubrir" : "Discover",
    href: p(`/products/${x.slug}`),
    image: x.heroPhoto ?? x.photos?.[0],
    art: x.art,
    // Product banners put the watch on the right: keep it in view when a portrait screen crops them.
    focus: x.heroPhoto ? "94%" : undefined,
  }));
  const slides = productSlides.length ? productSlides : home.hero.map((s, i) => {
    const product = s.product ? catalog.find(s.product) : undefined;
    return {
      eyebrow: s.eyebrow[lang],
      title: s.title[lang],
      cta: s.cta[lang],
      href: p(s.href),
      image: s.image,
      art: product?.art ?? HERO_ART[i % HERO_ART.length]!,
    };
  });

  return (
    <>
      <HeroSlideshow slides={slides} />

      <section className="section-block">
        <div className="page-pad">
          <SectionHead title={h.collections.title} sub={h.collections.sub} />
        </div>
        <Carousel per={4.4} label={h.collections.title} className="page-pad-left">
          {["all", ...shownThemes(catalog)].map((slug) => {
            const c = catalog.collection(slug);
            if (!c) return null;
            return (
              <Link key={slug} href={p(`/collections/${slug}`)} className="cat-tile">
                <Media slot="tile" src={c.banner} art={c.art} alt="" id={`cat-${slug}`} sizes="(max-width: 760px) 70vw, 23vw" />
                <span className="cat-label">
                  <strong>{c.title[lang]}</strong>
                  <span>{slug === "all" ? h.collections.allSub : c.description[lang]}</span>
                </span>
              </Link>
            );
          })}
        </Carousel>
      </section>

      <section className="banner">
        <Media slot="banner" art={art("for-her")} alt="" id="for-her" fill sizes="100vw" />
        <div className="banner-copy">
          <h2>{h.forHer.title}</h2>
          <p>{h.forHer.sub}</p>
          <Link href={p("/collections/for-her")} className="btn btn-orange">
            {h.forHer.cta}
          </Link>
        </div>
      </section>

      <section className="cards3">
        {h.cards.map((card, i) => {
          const cardArt = art(i === 0 ? "unique-pieces" : i === 1 ? "limited-edition" : "nature");
          return (
            <Link key={card.title} href={p(card.href)} className={`card3${i === 2 ? " card3-dark" : ""}`}>
              <Media slot="card" art={cardArt} alt="" id={`card3-${i}`} sizes="(max-width: 760px) 100vw, 33vw" />
              <div className="card3-body">
                <h3>{card.title}</h3>
                <p>{card.sub}</p>
                <span className="btn btn-outline">{card.cta}</span>
              </div>
            </Link>
          );
        })}
      </section>

      {h.splits.map((s, i) => (
        <Split key={s.title} id={`split-${i}`} title={s.title} text={s.text} cta={{ label: s.cta, href: p(s.href) }} art={SPLIT_ART[i]!} flip={i % 2 === 1} />
      ))}

      <section className="section-block">
        <div className="page-pad">
          <SectionHead title={h.favorites.title} sub={h.favorites.sub} />
        </div>
        <Carousel per={4.4} label={h.favorites.title} className="page-pad-left">
          {home.favorites.flatMap((slug) => {
            const product = catalog.find(slug);
            return product ? [<ProductCard key={slug} product={product} sizes="(max-width: 760px) 70vw, 23vw" />] : [];
          })}
        </Carousel>
      </section>

      <section className="featured">
        <Link href={p(`/products/${featured.slug}`)} className="featured-product">
          <div className="featured-top">
            <span className="product-tag">{t.ui.tags.limited}</span>
            <strong>{featured.name}</strong>
            <span className="featured-price">{money(featured.price, lang)}</span>
          </div>
          <div className="featured-shot">
            <ProductThumb product={featured} id="featured" sizes="(max-width: 760px) 90vw, 40vw" alt={featured.name} />
          </div>
        </Link>
        <div className="featured-scene">
          <Media slot="featured" art={featured.art} alt="" id="featured-scene" fill sizes="(max-width: 760px) 100vw, 50vw" />
        </div>
      </section>

      <Statement t={t} lang={lang} />

      <section className="section-block section-flush">
        <div className="page-pad">
          <SectionHead title={h.mosaic.title} sub={h.mosaic.sub} />
        </div>
        <Mosaic tiles={mosaicTiles(catalog, t, lang)} />
      </section>

      <div className="page-pad trust-wrap">
        <TrustBar items={t.trust} lang={lang} />
      </div>
    </>
  );
}

function Statement({ t, lang }: { t: Dict; lang: Locale }) {
  const s = t.home.statement;
  return (
    <section className="statement">
      <div className="statement-media">
        <Media slot="split" art={{ pattern: "enso", colors: ["#c9ccd1", "#8a9099", "#e9ebee"], finish: "steel", shape: "octagon" }} alt="" id="statement" fill sizes="50vw" />
      </div>
      <div className="statement-panel">
        <p className="statement-kicker">{s.kicker}</p>
        <p className="statement-title" aria-label={s.lines.join(" ")}>
          {s.lines.map((line, i) => (
            <span key={line} className={i === 1 ? "hl" : undefined}>
              {line}
            </span>
          ))}
        </p>
        <p className="statement-text">{s.text}</p>
        <Link href={localePath(lang, "/pages/about")} className="btn btn-outline-orange">
          {s.cta}
        </Link>
      </div>
    </section>
  );
}
