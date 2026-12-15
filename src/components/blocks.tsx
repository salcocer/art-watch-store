import Link from "next/link";
import { localePath, type Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";
import type { Art } from "@/lib/catalog";
import type { Slot } from "@/lib/images";
import { Icon, type IconName } from "./icons";
import { Media } from "./media";

/** Navy section title with an italic grey line under it. */
export function SectionHead({ title, sub, as: Tag = "h2" }: { title: string; sub?: string; as?: "h1" | "h2" }) {
  return (
    <div className="section-head">
      <Tag>{title}</Tag>
      {sub && <p>{sub}</p>}
    </div>
  );
}

export interface MosaicTile {
  label: string;
  href: string;
  art: Art;
  image?: string;
  /** Left out (its collection is hidden or gone). */
  hidden?: boolean;
}

// How much of the page each tile size spans, for its image's `sizes`.
const WIDTH: Record<string, string> = { q: "25vw", h: "50vw", tq: "75vw" };

/** Three rows of image tiles: ¼ ½ ¼, ¾ ¼, ½ ½. */
export function Mosaic({ tiles }: { tiles: MosaicTile[] }) {
  const spans = ["q", "h", "q", "tq", "q", "h", "h"];
  return (
    <div className="mosaic">
      {tiles
        .filter((tile) => !tile.hidden)
        .slice(0, 7)
        .map((tile, i) => (
          <Link key={tile.href + i} href={tile.href} className={`mosaic-tile mosaic-${spans[i]}`}>
            <Media slot="mosaic" src={tile.image} art={tile.art} alt="" id={`mosaic-${i}`} fill sizes={`(max-width: 760px) 100vw, ${WIDTH[spans[i]!]}`} />
            <span className="mosaic-label">{tile.label}</span>
          </Link>
        ))}
    </div>
  );
}

/** Four boxes: quality, returns, shipping, support. */
export function TrustBar({ items, lang }: { items: Dict["trust"]; lang: Locale }) {
  return (
    <ul className="trust">
      {items.map((item) => (
        <li key={item.title}>
          <Icon name={item.icon as IconName} size={26} />
          <h3>{item.title}</h3>
          <p>
            {item.link ? (
              <Linked text={item.text} token="link" label={item.link} href={localePath(lang, "/policies/refund-policy")} />
            ) : (
              item.text
            )}
          </p>
        </li>
      ))}
    </ul>
  );
}

/** Puts a link where {token} appears in a sentence. */
export function Linked({ text, token, label, href }: { text: string; token: string; label: string; href: string }) {
  const [before, after] = text.split(`{${token}}`);
  return (
    <>
      {before}
      <Link href={href}>{label}</Link>
      {after}
    </>
  );
}

interface SplitProps {
  title: string;
  sub?: string;
  text: string | string[];
  cta?: { label: string; href: string };
  art: Art;
  image?: string;
  slot?: Slot;
  /** Put the image on the right. */
  flip?: boolean;
  id: string;
  tone?: "cream" | "white";
  children?: React.ReactNode;
}

/** Half image, half text on cream. */
export function Split({ title, sub, text, cta, art, image, slot = "split", flip, id, tone = "cream", children }: SplitProps) {
  const paragraphs = Array.isArray(text) ? text : [text];
  return (
    <section className={`split split-${tone}${flip ? " split-flip" : ""}`}>
      <div className="split-media">
        <Media slot={slot} src={image} art={art} alt="" id={id} fill sizes="(max-width: 760px) 100vw, 50vw" />
      </div>
      <div className="split-copy">
        <h2>{title}</h2>
        {sub && <p className="split-sub">{sub}</p>}
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        {children}
        {cta && (
          <Link className="btn btn-navy" href={cta.href}>
            {cta.label}
          </Link>
        )}
      </div>
    </section>
  );
}

/** Full-width page header image (About, Contact, FAQ). */
export function PageBanner({ art, image, id }: { art: Art; image?: string; id: string }) {
  return (
    <div className="page-banner">
      <Media slot="pageBanner" src={image} art={art} alt="" id={id} fill priority />
    </div>
  );
}

/** Title, italic subtitle and a bold navy intro paragraph. */
export function PageIntro({ title, sub, intro, subTone = "grey" }: { title: string; sub: string; intro?: string; subTone?: "grey" | "teal" }) {
  return (
    <div className="page-intro">
      <h1>{title}</h1>
      <p className={`page-sub page-sub-${subTone}`}>{sub}</p>
      {intro && <p className="page-lead">{intro}</p>}
    </div>
  );
}

