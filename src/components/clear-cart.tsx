"use client";

import { useEffect } from "react";
import { store } from "@/lib/cart";
import { track, trackVisit } from "@/lib/track";

/** Empties the cart once, after a paid checkout. */
export function ClearCart() {
  useEffect(() => store.clear(), []);
  return null;
}

/** Opens the cart drawer, e.g. when a customer comes back from checkout. */
export function OpenCart() {
  useEffect(() => store.openCart(), []);
  return null;
}

/** Remembers that this product was viewed, for the search window. */
export function TrackView({ slug }: { slug: string }) {
  useEffect(() => {
    store.viewed(slug);
    track("view", slug);
  }, [slug]);
  return null;
}

/** Counts the visit once per tab session, with where it came from (for Admin → Analítica). */
export function TrackVisit() {
  useEffect(() => trackVisit(), []);
  return null;
}
