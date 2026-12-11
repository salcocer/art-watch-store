"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Art } from "@/lib/catalog";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";
import { Media } from "./media";

export interface GalleryItem {
  type: string;
  title: string;
  text: string;
  art: Art;
  image?: string;
}

interface Props {
  title: [string, string];
  filters: { all: string; personal: string; corporate: string };
  items: GalleryItem[];
}

/**
 * On desktop the section pins to the screen and scrolling down moves the
 * gallery sideways. On phones it's a normal swipeable row.
 */
export function PinnedGallery({ title, filters, items }: Props) {
  const { ui } = useI18n();
  const [filter, setFilter] = useState<"all" | "personal" | "corporate">("all");
  const section = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState<number | undefined>();
  const [travelX, setTravelX] = useState(0);
  const [progress, setProgress] = useState(0);
  const [pinned, setPinned] = useState(false);
  const shown = items.map((item, i) => ({ ...item, n: i + 1 })).filter((i) => filter === "all" || i.type === filter);

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const pin = window.matchMedia("(min-width: 990px)").matches && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const overflow = Math.max(0, el.scrollWidth - el.clientWidth);
    setPinned(pin);
    setTravelX(overflow);
    setHeight(pin ? window.innerHeight + overflow : undefined);
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [measure, filter]);

  useEffect(() => {
    if (!pinned) return;
    const onScroll = () => {
      const el = section.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      const travel = el.offsetHeight - window.innerHeight;
      setProgress(travel > 0 ? Math.min(1, Math.max(0, -top / travel)) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pinned, height]);

  const step = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    if (pinned) window.scrollBy({ top: dir * (card.offsetWidth + 16), behavior: "smooth" });
    else el.scrollBy({ left: dir * (card.offsetWidth + 16), behavior: "smooth" });
  };

  const offset = pinned ? progress * travelX : 0;

  return (
    <section ref={section} className={`one-of-one${pinned ? " is-pinned" : ""}`} style={{ height }}>
      <div className="one-sticky">
        <div className="bespoke-wrap one-head">
          <h2 className="mega-title">
            <span className="cream">{title[0]}</span>
            <span className="teal">{title[1]}</span>
          </h2>
          <div className="one-controls">
            {(["all", "personal", "corporate"] as const).map((key) => (
              <button key={key} className={`chip-dark${filter === key ? " is-active" : ""}`} onClick={() => setFilter(key)} aria-pressed={filter === key}>
                {filters[key]}
              </button>
            ))}
            <button className="round-btn" onClick={() => step(-1)} aria-label={ui.carousel.prev}>
              <Icon name="arrowLeft" size={18} />
            </button>
            <button className="round-btn" onClick={() => step(1)} aria-label={ui.carousel.next}>
              <Icon name="arrowRight" size={18} />
            </button>
          </div>
        </div>
        <div className="one-track" ref={track} style={pinned ? { transform: `translateX(${-offset}px)` } : undefined}>
          {shown.map((item) => (
            <figure key={item.n} className="one-card">
              <Media slot="portrait" src={item.image} art={item.art} alt="" id={`one-${item.n}`} sizes="240px" />
              <figcaption>
                <span className="one-num">{String(item.n).padStart(2, "0")}</span>
                <strong>{item.title}</strong>
                <span>{item.text}</span>
              </figcaption>
            </figure>
          ))}
        </div>
        <div className="bespoke-wrap">
          <div className="one-progress">
            <span style={{ width: `${pinned ? Math.max(8, progress * 100) : 100}%` }} />
          </div>
        </div>
      </div>
    </section>
  );
}
