"use client";

import { useEffect } from "react";
import { store } from "@/lib/cart";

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
  useEffect(() => store.viewed(slug), [slug]);
  return null;
}
