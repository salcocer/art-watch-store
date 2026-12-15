import Link from "next/link";
import { Mosaic, SectionHead, Split, TrustBar } from "@/components/blocks";
import { Carousel } from "@/components/carousel";
import { HeroSlideshow } from "@/components/hero-slideshow";
import { Media } from "@/components/media";
import { ProductCard } from "@/components/product-card";
import { ProductThumb } from "@/components/product-thumb";
import { localePath, type Locale } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { money, type Art } from "@/lib/catalog";
import { getCatalog, getHomepage, getHomeSections } from "@/lib/catalog-server";
import type { HomeSections } from "@/lib/home-sections";
import { carouselSizes } from "@/lib/images";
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
  const [{ lang, t }, catalog, home, s] = await Promise.all([getDict(), getCatalog(), getHomepage(), getHomeSections()]);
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
      {s.hero.visible && slides.length > 0 ? (
        <HeroSlideshow slides={slides} />
      ) : (
        // Without the slideshow the header can't float over it (globals.css, .home-no-hero).
        <div className="home-no-hero" />
      )}

      {s.collections.visible && (
        <section className="section-block">
          <div className="page-pad">
            <SectionHead title={s.collections.title[lang]} sub={s.collections.sub[lang] || undefined} />
          </div>
          <Carousel per={4.4} label={s.collections.title[lang]} className="page-pad-left">
            {["all", ...shownThemes(catalog)].map((slug) => {
              const c = catalog.collection(slug);
              if (!c) return null;
              return (
                <Link key={slug} href={p(`/collections/${slug}`)} className="cat-tile">
                  <Media slot="tile" src={c.banner} art={c.art} alt="" id={`cat-${slug}`} sizes={carouselSizes(4.4)} />
                  <span className="cat-label">
                    <strong>{c.title[lang]}</strong>
                    <span>{slug === "all" ? s.collections.allSub[lang] : c.description[lang]}</span>
                  </span>
                </Link>
              );
            })}
          </Carousel>
        </section>
      )}

      {s.forHer.visible && (
        <section className="banner">
          <Media slot="banner" src={s.forHer.image} art={art("for-her")} alt="" id="for-her" fill sizes="100vw" />
          <div className="banner-copy">
            {s.forHer.title[lang] && <h2>{s.forHer.title[lang]}</h2>}
            {s.forHer.sub[lang] && <p>{s.forHer.sub[lang]}</p>}
            {s.forHer.cta[lang] && (
              <Link href={p(s.forHer.href)} className="btn btn-orange">
                {s.forHer.cta[lang]}
              </Link>
            )}
          </div>
        </section>
      )}

      {s.cards.visible && <Cards cards={s.cards.items} lang={lang} art={art} />}

      {s.splits.visible &&
        s.splits.items
          .filter((x) => x.visible)
          .map((x, i) => (
            <Split
              key={i}
              id={`split-${i}`}
              title={x.title[lang]}
              text={x.text[lang]}
              cta={x.cta[lang] ? { label: x.cta[lang], href: p(x.href) } : undefined}
              art={SPLIT_ART[i % SPLIT_ART.length]!}
              image={x.image}
              flip={i % 2 === 1}
            />
          ))}

      {s.favorites.visible && (
        <section className="section-block">
          <div className="page-pad">
            <SectionHead title={s.favorites.title[lang]} sub={s.favorites.sub[lang] || undefined} />
          </div>
          <Carousel per={4.4} label={s.favorites.title[lang]} className="page-pad-left">
            {home.favorites.flatMap((slug) => {
              const product = catalog.find(slug);
              return product ? [<ProductCard key={slug} product={product} sizes={carouselSizes(4.4)} />] : [];
            })}
          </Carousel>
        </section>
      )}

      {s.featured.visible && (
        <section className="featured">
          <Link href={p(`/products/${featured.slug}`)} className="featured-product">
            <div className="featured-top">
              {s.featured.tag[lang] && <span className="product-tag">{s.featured.tag[lang]}</span>}
              <strong>{featured.name}</strong>
              <span className="featured-price">{money(featured.price, lang)}</span>
            </div>
            <div className="featured-shot">
              <ProductThumb product={featured} id="featured" sizes="(max-width: 760px) 100vw, 55vw" alt={featured.name} />
            </div>
          </Link>
          <div className="featured-scene">
            <Media slot="featured" src={s.featured.image} art={featured.art} alt="" id="featured-scene" fill sizes="(max-width: 760px) 100vw, 50vw" />
          </div>
        </section>
      )}

      {s.statement.visible && <Statement s={s.statement} lang={lang} />}

      {s.mosaic.visible && (
        <section className="section-block section-flush">
          <div className="page-pad">
            <SectionHead title={s.mosaic.title[lang]} sub={s.mosaic.sub[lang] || undefined} />
          </div>
          <Mosaic
            tiles={mosaicTiles(catalog, t, lang).map((tile, i) => {
              const edit = s.mosaic.tiles[i];
              if (!edit) return tile;
              const href = p(edit.href);
              // A tile pointed somewhere else no longer depends on its collection being there.
              return { ...tile, label: edit.label[lang], href, image: edit.image ?? tile.image, hidden: tile.hidden && href === tile.href };
            })}
          />
        </section>
      )}

      {s.trust.visible && (
        <div className="page-pad trust-wrap">
          <TrustBar items={t.trust} lang={lang} />
        </div>
      )}
    </>
  );
}

// Card art by position when a card has no photo.
const CARD_ART = ["unique-pieces", "limited-edition", "nature"];

function Cards({ cards, lang, art }: { cards: HomeSections["cards"]["items"]; lang: Locale; art: (slug: string) => Art }) {
  const shown = cards.map((card, i) => ({ card, i })).filter(({ card }) => card.visible);
  if (!shown.length) return null;
  return (
    <section className="cards3" style={{ "--cols": shown.length } as React.CSSProperties}>
      {shown.map(({ card, i }) => (
        <Link key={i} href={localePath(lang, card.href)} className={`card3${i === 2 ? " card3-dark" : ""}`}>
          <Media slot="card" src={card.image} art={art(CARD_ART[i] ?? "all")} alt="" id={`card3-${i}`} sizes="(max-width: 760px) 100vw, 33vw" />
          <div className="card3-body">
            {card.title[lang] && <h3>{card.title[lang]}</h3>}
            {card.text[lang] && <p>{card.text[lang]}</p>}
            {card.cta[lang] && <span className="btn btn-outline">{card.cta[lang]}</span>}
          </div>
        </Link>
      ))}
    </section>
  );
}

function Statement({ s, lang }: { s: HomeSections["statement"]; lang: Locale }) {
  const lines = s.lines.map((l) => l[lang]).filter(Boolean);
  return (
    <section className="statement">
      <div className="statement-media">
        <Media
          slot="split"
          src={s.image}
          art={{ pattern: "enso", colors: ["#c9ccd1", "#8a9099", "#e9ebee"], finish: "steel", shape: "octagon" }}
          alt=""
          id="statement"
          fill
          sizes="50vw"
        />
      </div>
      <div className="statement-panel">
        {s.kicker[lang] && <p className="statement-kicker">{s.kicker[lang]}</p>}
        <p className="statement-title" aria-label={lines.join(" ")}>
          {lines.map((line, i) => (
            <span key={i} className={i === 1 ? "hl" : undefined}>
              {line}
            </span>
          ))}
        </p>
        {s.text[lang] && <p className="statement-text">{s.text[lang]}</p>}
        {s.cta[lang] && (
          <Link href={localePath(lang, s.href)} className="btn btn-outline-orange">
            {s.cta[lang]}
          </Link>
        )}
      </div>
    </section>
  );
}
