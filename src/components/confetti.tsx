"use client";

import { useEffect } from "react";

// Store colors: teal, orange, yellow, navy, cream.
const COLORS = ["#40bec1", "#f16235", "#ffd23f", "#124370", "#f9f4e4"];

/**
 * A burst of confetti for a paid order, once per order (reloading the page
 * doesn't repeat it). Skipped for visitors who prefer reduced motion.
 */
export function Confetti({ id }: { id: string }) {
  useEffect(() => {
    const key = `nanudi-confetti-${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      // Storage unavailable: celebrate anyway.
    }
    let stopped = false;
    import("canvas-confetti").then(({ default: confetti }) => {
      if (stopped) return;
      try {
        sessionStorage.setItem(key, "1");
      } catch {}
      const base = { colors: COLORS, disableForReducedMotion: true, zIndex: 1000 };
      confetti({ ...base, particleCount: 140, spread: 90, startVelocity: 45, origin: { y: 0.55 } });
      // Then a second and a half of confetti from both sides.
      const end = Date.now() + 1500;
      const frame = () => {
        if (stopped) return;
        confetti({ ...base, particleCount: 3, angle: 60, spread: 55, origin: { x: 0, y: 0.7 } });
        confetti({ ...base, particleCount: 3, angle: 120, spread: 55, origin: { x: 1, y: 0.7 } });
        if (Date.now() < end) requestAnimationFrame(frame);
      };
      frame();
    });
    return () => {
      stopped = true;
    };
  }, [id]);

  return null;
}
