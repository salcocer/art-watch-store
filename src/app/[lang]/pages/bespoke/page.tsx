import type { Metadata } from "next";
import { LeadForm } from "@/components/forms";
import { Icon } from "@/components/icons";
import { Media } from "@/components/media";
import { PinnedGallery } from "@/components/pinned-gallery";
import { getDict } from "@/i18n/get";
import type { Art } from "@/lib/catalog";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.bespoke.metaTitle, description: t.bespoke.metaDescription };
}

// Placeholder art for the gallery, cycled through the twelve commissions.
const GALLERY_ART: Art[] = [
  { pattern: "kawaii", colors: ["#fff4c2", "#d9a066", "#7a5a3a"], finish: "steel" },
  { pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#2b4a6b"], finish: "gold" },
  { pattern: "speedlines", colors: ["#ffd23f", "#e02b20", "#1a1f2b"], finish: "steel" },
  { pattern: "waves", colors: ["#e9f4f2", "#40bec1", "#124370"], finish: "steel" },
  { pattern: "speedlines", colors: ["#fff1d6", "#f16235", "#2a2a2a"], shape: "octagon", finish: "black" },
  { pattern: "sakura", colors: ["#fff6e0", "#e89ab8", "#3a2550"], finish: "gold" },
  { pattern: "kawaii", colors: ["#ffffff", "#9fd8f0", "#2b5d8a"], finish: "steel" },
  { pattern: "cosmos", colors: ["#ffe08a", "#b48ae0", "#2b1d4a"], finish: "steel" },
  { pattern: "mecha", colors: ["#40bec1", "#2b5d8a", "#0b1a2b"], shape: "octagon", finish: "steel" },
  { pattern: "enso", colors: ["#d4af37", "#5a5a5a", "#0d0d0d"], finish: "gold" },
  { pattern: "kawaii", colors: ["#fff0d9", "#ffb3c7", "#b9e6f0"], finish: "white" },
  { pattern: "mecha", colors: ["#f16235", "#124370", "#f9f4e4"], shape: "octagon", finish: "black" },
];

export default async function BespokePage() {
  const { t } = await getDict();
  const b = t.bespoke;

  return (
    <div className="bespoke">
      <section className="bespoke-hero">
        <div className="bespoke-wrap bespoke-hero-grid">
          <div>
            <p className="pill-tag">
              <span className="dot" /> {b.tag}
            </p>
            <h1 className="mega-title mega-xl">
              {b.headline.map((line, i) => (
                <span key={line} className={i === 0 ? "ink" : "navy"}>
                  {line}
                </span>
              ))}
            </h1>
            <p className="bespoke-text">{b.text}</p>
            <div className="bespoke-ctas">
              <a href="#commission" className="btn btn-ink">
                {b.cta} <Icon name="arrowRight" size={16} />
              </a>
              <a href="#studio" className="link-underline">
                {b.tour} <Icon name="arrowDown" size={14} />
              </a>
            </div>
            <p className="bespoke-note">{b.note}</p>
          </div>
          <div className="reel">
            <Media slot="reel" art={{ pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#3a2550"], finish: "gold" }} alt="" id="reel" fill sizes="340px" priority />
            <span className="reel-progress" />
          </div>
        </div>
      </section>

      <section className="bespoke-who">
        <div className="bespoke-wrap">
          <div className="who-head">
            <h2 className="mega-title mega-lg">
              <span className="ink">{b.whoTitle[0]}</span>
              <span className="navy">{b.whoTitle[1]}</span>
            </h2>
            <p>{b.whoText}</p>
          </div>
          <div className="paths">
            {b.paths.map((path, i) => (
              <a key={path.key} href="#gallery" className="path-card">
                <div className="path-media">
                  <span className="path-num">{String(i + 1).padStart(2, "0")}</span>
                  <Media slot="tile" art={GALLERY_ART[i * 9]!} variant="product" alt="" id={`path-${path.key}`} sizes="(max-width: 760px) 100vw, 480px" />
                </div>
                <div className="path-foot">
                  <span>
                    <strong>{path.title}</strong>
                    <small>{path.text}</small>
                  </span>
                  <span className="round-btn round-ink">
                    <Icon name="arrowRight" size={18} />
                  </span>
                </div>
              </a>
            ))}
          </div>
        </div>
      </section>

      <div id="gallery">
        <PinnedGallery
          title={[b.galleryTitle[0]!, b.galleryTitle[1]!]}
          filters={b.filters}
          items={b.gallery.map((g, i) => ({ ...g, art: GALLERY_ART[i % GALLERY_ART.length]! }))}
        />
      </div>

      <section className="canvas" id="studio">
        <div className="bespoke-wrap canvas-grid">
          <div className="canvas-media">
            <span className="pill-tag pill-light">{b.canvasTag}</span>
            <Media slot="portrait" art={{ pattern: "kawaii", colors: ["#fff4c2", "#f16235", "#8fd3f4"], finish: "gold" }} alt="" id="studio" sizes="(max-width: 760px) 100vw, 450px" />
          </div>
          <div>
            <h2 className="mega-title mega-md">
              <span className="ink">{b.canvasTitle[0]}</span>
              <span className="navy">{b.canvasTitle[1]}</span>
            </h2>
            <ol className="steps">
              {b.steps.map((step, i) => (
                <li key={step.title}>
                  <span className="step-num">{String(i + 1).padStart(2, "0")}</span>
                  <span>
                    <strong>{step.title}</strong>
                    <small>{step.text}</small>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="commission" id="commission">
        <span className="watermark" aria-hidden="true">
          NANUDI
        </span>
        <div className="bespoke-wrap commission-grid">
          <div>
            <p className="kicker-teal">{b.formKicker}</p>
            <h2 className="mega-title mega-lg">
              {b.formTitle.map((line, i) => (
                <span key={line} className={i === 0 ? "cream" : "teal"}>
                  {line}
                </span>
              ))}
            </h2>
            <p className="commission-text">{b.formText}</p>
          </div>
          <div className="form-card">
            <LeadForm kind="bespoke" tone="card" />
          </div>
        </div>
      </section>
    </div>
  );
}
