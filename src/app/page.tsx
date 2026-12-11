import Link from "next/link";
import { CollectionGrid } from "@/components/collection-grid";
import { FaqList } from "@/components/faq-list";
import { ProductGrid } from "@/components/product-card";
import { WatchArt } from "@/components/watch-art";
import { findProduct, money, PRODUCTS, STORE } from "@/lib/catalog";

const FAVORITES = ["tide-line", "night-orbit", "last-light", "koi-pair"];

const STEPS = [
  { title: "Sketch", text: "Every design starts on paper, sized to the exact dial it will live on." },
  { title: "Prepare", text: "We open a new watch, lift the dial out and prime it for paint." },
  { title: "Paint", text: "Layer by layer with fine brushes, then a clear varnish to protect it." },
  { title: "Test", text: "Reassembled, sealed and run for 24 hours before it ships to you." },
];

export default function Home() {
  const hero = findProduct("night-orbit")!;
  const heroSide = [findProduct("tide-line")!, findProduct("last-light")!];
  const favorites = FAVORITES.map((s) => findProduct(s)!);

  return (
    <>
      <section className="hero">
        <div className="wrap hero-inner">
          <div className="hero-copy">
            <p className="eyebrow">New · Winter editions</p>
            <h1>
              Art you can <em>wear</em> on your wrist.
            </h1>
            <p className="lede">
              Every dial is painted by hand, one at a time, so no two watches are the same. Pick a limited edition or
              commission your own.
            </p>
            <div className="hero-ctas">
              <Link className="btn" href="/shop">Shop the watches</Link>
              <Link className="btn btn-ghost" href="/bespoke">Commission yours</Link>
            </div>
          </div>
          <div className="hero-art">
            <div className="hero-blob" />
            <WatchArt className="hero-watch" art={hero.art} finish="gold" id="hero-main" label={hero.name} />
            <WatchArt className="hero-watch hero-watch-l" art={heroSide[0]!.art} finish="steel" id="hero-l" label={heroSide[0]!.name} />
            <WatchArt className="hero-watch hero-watch-r" art={heroSide[1]!.art} finish="black" id="hero-r" label={heroSide[1]!.name} />
          </div>
        </div>
      </section>

      <div className="marquee" aria-hidden="true">
        <div className="marquee-track">
          {Array.from({ length: 2 }, (_, k) => (
            <span key={k}>
              Painted by hand ✦ No two alike ✦ Signed and numbered ✦ Ships worldwide ✦ Gift box included ✦
            </span>
          ))}
        </div>
      </div>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">Collections</p>
              <h2>Find your world</h2>
            </div>
            <Link href="/collections" className="link-arrow">All collections</Link>
          </div>
          <CollectionGrid />
        </div>
      </section>

      <section className="section section-alt">
        <div className="wrap">
          <div className="section-head">
            <div>
              <p className="eyebrow">Most loved</p>
              <h2>Our favourites</h2>
            </div>
            <Link href="/shop" className="link-arrow">Shop all</Link>
          </div>
          <ProductGrid products={favorites} />
        </div>
      </section>

      <section className="section">
        <div className="wrap split">
          <Link href="/bespoke" className="panel panel-dark">
            <p className="eyebrow">Bespoke</p>
            <h2>Your idea, painted by hand</h2>
            <p>Your dog, your hometown, your favorite painting. Tell us, approve the sketch, and we paint it.</p>
            <span className="link-arrow">From {money(findProduct("bespoke")!.options[0]!.price)}</span>
          </Link>
          <Link href="/shop" className="panel panel-accent">
            <p className="eyebrow">Limited editions</p>
            <h2>Small runs, numbered by hand</h2>
            <p>
              {PRODUCTS.filter((p) => p.edition).length} designs in runs of 25 to 30. When a run is gone, we
              don&apos;t paint it again.
            </p>
            <span className="link-arrow">See the editions</span>
          </Link>
        </div>
      </section>

      <section className="section section-alt" id="process">
        <div className="wrap">
          <div className="section-head section-head-center">
            <p className="eyebrow">The process</p>
            <h2>From a plain watch to a one-of-one</h2>
          </div>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="step-num">0{i + 1}</span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section gift">
        <div className="wrap gift-inner">
          <div>
            <p className="eyebrow">Gifting</p>
            <h2>The gift they won&apos;t find anywhere else</h2>
            <p>
              Every watch arrives in a linen gift box with a care card. Add a note at checkout and we&apos;ll
              handwrite it for you.
            </p>
          </div>
          <Link className="btn btn-light" href="/shop">Find a gift</Link>
        </div>
      </section>

      <section className="section" id="story">
        <div className="wrap story">
          <div className="story-art">
            <WatchArt art={findProduct("fern-study")!.art} finish="gold" id="story" label="Fern Study" />
          </div>
          <div>
            <p className="eyebrow">Our story</p>
            <h2>Started at a kitchen table</h2>
            <p>
              {STORE.name} began with one watch, a set of brushes and a question: why do watch dials all look the
              same? A few hundred dials later, we still paint every one by hand in our small studio.
            </p>
            <dl className="stats">
              <div><dt>6 h</dt><dd>to paint one dial</dd></div>
              <div><dt>24 h</dt><dd>of testing each</dd></div>
              <div><dt>1</dt><dd>of each, ever</dd></div>
            </dl>
          </div>
        </div>
      </section>

      <section className="section section-alt">
        <div className="wrap narrow">
          <div className="section-head section-head-center">
            <p className="eyebrow">Questions</p>
            <h2>Good to know</h2>
          </div>
          <FaqList />
        </div>
      </section>
    </>
  );
}
