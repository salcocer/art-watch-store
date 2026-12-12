import type { Metadata } from "next";
import { Mosaic, PageBanner, PageIntro, Split } from "@/components/blocks";
import { Icon, type IconName } from "@/components/icons";
import { Media } from "@/components/media";
import { getDict } from "@/i18n/get";
import type { Art } from "@/lib/catalog";
import { getCatalog } from "@/lib/catalog-server";
import { mosaicTiles } from "@/lib/mosaic";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.about.metaTitle, description: t.about.intro };
}

const BLOCK_ART: Art[] = [
  { pattern: "kawaii", colors: ["#fff4c2", "#d9a066", "#c9ccd1"], finish: "steel" },
  { pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#8fd3f4"], finish: "steel" },
  { pattern: "speedlines", colors: ["#ffd23f", "#f16235", "#d9a066"], finish: "steel" },
  { pattern: "mecha", colors: ["#7cff6b", "#e02b20", "#8fd3f4"], shape: "octagon", finish: "steel" },
  { pattern: "waves", colors: ["#e9f4f2", "#40bec1", "#1b2a3a"], finish: "steel" },
];

export default async function AboutPage() {
  const { lang, t } = await getDict();
  const a = t.about;
  return (
    <>
      <PageBanner id="about-banner" art={{ pattern: "speedlines", colors: ["#40bec1", "#124370", "#0b1a2b"], shape: "octagon" }} />
      <div className="page-pad">
        <PageIntro title={a.title} sub={a.sub} intro={a.intro} />
      </div>

      {a.blocks.map((block, i) => (
        <Split key={block.title} id={`about-${i}`} title={block.title} sub={block.sub} text={block.text} art={BLOCK_ART[i]!} flip={i % 2 === 0} />
      ))}

      <section className="page-pad values">
        <PageIntro title={a.valuesTitle} sub={a.valuesSub} intro={a.valuesIntro} />
        <div className="pillars">
          <Media slot="card" art={{ pattern: "cosmos", colors: ["#e02b20", "#2b4a8a", "#0b1630"], finish: "steel" }} alt="" id="pillars" sizes="(max-width: 760px) 100vw, 50vw" />
          <div>
            <h2>{a.pillarsTitle}</h2>
            <p className="pillars-sub">{a.pillarsSub}</p>
            <ul className="pillar-list">
              {a.pillars.map((pillar) => (
                <li key={pillar.title}>
                  <Icon name={pillar.icon as IconName} size={28} />
                  <span>
                    <strong>{pillar.title}</strong>
                    <small>{pillar.text}</small>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="section-block section-flush">
        <div className="page-pad">
          <PageIntro title={a.discoverTitle} sub={a.discoverSub} intro={a.discoverText} />
        </div>
        <Mosaic tiles={mosaicTiles(await getCatalog(), t, lang)} />
      </section>
    </>
  );
}
