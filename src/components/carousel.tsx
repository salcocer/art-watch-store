"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";

/**
 * A horizontal rail of items that snaps item by item. Arrows appear on hover
 * (desktop) and the rail swipes on touch screens. Items set their own width
 * through the --per CSS variable (items visible per screen).
 */
export function Carousel({ children, per = 4.4, className, label }: { children: React.ReactNode; per?: number; className?: string; label?: string }) {
  const { ui } = useI18n();
  const rail = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });

  const update = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    setEdges({ start: el.scrollLeft < 4, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    update();
    const el = rail.current;
    el?.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      el?.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [update]);

  const move = (dir: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const item = el.firstElementChild as HTMLElement | null;
    const step = item ? item.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0") : el.clientWidth / 2;
    el.scrollBy({ left: dir * step * Math.max(1, Math.floor(per)), behavior: "smooth" });
  };

  return (
    <div className={`carousel${className ? ` ${className}` : ""}`} style={{ "--per": per } as React.CSSProperties}>
      <div className="carousel-rail" ref={rail} role="region" aria-label={label} tabIndex={0}>
        {children}
      </div>
      <button className="carousel-arrow carousel-prev" onClick={() => move(-1)} disabled={edges.start} aria-label={ui.carousel.prev}>
        <Icon name="chevronLeft" />
      </button>
      <button className="carousel-arrow carousel-next" onClick={() => move(1)} disabled={edges.end} aria-label={ui.carousel.next}>
        <Icon name="chevronRight" />
      </button>
    </div>
  );
}
