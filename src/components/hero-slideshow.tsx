"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fmt } from "@/i18n/config";
import type { Art } from "@/lib/catalog";
import { HERO_SIZES } from "@/lib/images";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";
import { Media } from "./media";

export interface Slide {
  eyebrow: string;
  title: string;
  cta: string;
  href: string;
  art: Art;
  image?: string;
  /** Horizontal crop (CSS object-position x) on portrait screens, which show only a slice of the wide photo. */
  focus?: string;
}

const INTERVAL = 6000;

/** Full-screen slideshow: slides move sideways, autoplay with pause and dots. */
export function HeroSlideshow({ slides }: { slides: Slide[] }) {
  const { ui } = useI18n();
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!playing || slides.length < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % slides.length), INTERVAL);
    return () => clearTimeout(timer);
  }, [index, playing, slides.length]);

  const go = (i: number) => setIndex((i + slides.length) % slides.length);

  return (
    <section className="hero" aria-roledescription="carousel">
      <div className="hero-track" style={{ transform: `translateX(calc(${index} * (-100% - 8px)))` }}>
        {slides.map((s, i) => (
          <div
            key={s.href + i}
            className="hero-slide"
            role="group"
            aria-roledescription="slide"
            aria-label={fmt(ui.slideshow.slide, { n: i + 1, total: slides.length })}
            aria-hidden={i !== index}
            inert={i !== index}
            style={s.focus ? ({ "--hero-x": s.focus } as React.CSSProperties) : undefined}
          >
            <Media slot="hero" src={s.image} art={s.art} alt="" id={`hero-${i}`} fill priority={i === 0} sizes={HERO_SIZES} className="hero-media" />
            <div className="hero-shade" />
            <div className="hero-copy">
              <p className="hero-eyebrow">{s.eyebrow}</p>
              <h2 className="hero-title">{s.title}</h2>
              <Link href={s.href} className="btn btn-teal">
                {s.cta}
              </Link>
            </div>
          </div>
        ))}
      </div>
      {slides.length > 1 && (
        <>
          <button className="hero-arrow hero-prev" onClick={() => go(index - 1)} aria-label={ui.slideshow.prev}>
            <Icon name="chevronLeft" size={28} />
          </button>
          <button className="hero-arrow hero-next" onClick={() => go(index + 1)} aria-label={ui.slideshow.next}>
            <Icon name="chevronRight" size={28} />
          </button>
          <div className="hero-controls">
            <button onClick={() => setPlaying(!playing)} aria-label={playing ? ui.slideshow.pause : ui.slideshow.play}>
              <Icon name={playing ? "pause" : "play"} size={14} strokeWidth={2.4} />
            </button>
            {slides.map((_, i) => (
              <button
                key={i}
                className={`hero-dot${i === index ? " is-active" : ""}`}
                onClick={() => go(i)}
                aria-label={fmt(ui.slideshow.slide, { n: i + 1, total: slides.length })}
                aria-current={i === index}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}
