"use client";

import { useSyncExternalStore } from "react";
import { findProduct } from "./catalog";
import type { CartLine } from "./schemas";

// The cart lives in the browser (saved to localStorage), and the drawer's
// open state lives here too so any "Add to cart" button can open it.

interface CartState {
  lines: CartLine[];
  open: boolean;
}

const KEY = "cart-v1";
const EMPTY: CartState = { lines: [], open: false };
let state: CartState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded) return;
  loaded = true;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as CartLine[];
    // Drop anything that's been removed from the catalog since.
    const lines = saved.filter((l) => findProduct(l.slug)?.options.some((o) => o.id === l.optionId));
    state = { ...state, lines };
  } catch {
    // Private mode or corrupted data: start empty.
  }
}

function set(next: Partial<CartState>) {
  state = { ...state, ...next };
  if (next.lines) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.lines));
    } catch {
      // Storage unavailable: the cart still works for this visit.
    }
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  load();
  listeners.add(listener);
  listener();
  return () => listeners.delete(listener);
}

export function useCart() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

export const cart = {
  add(slug: string, optionId: string, qty = 1) {
    load();
    const lines = [...state.lines];
    const existing = lines.findIndex((l) => l.slug === slug && l.optionId === optionId);
    if (existing >= 0) {
      const line = lines[existing]!;
      lines[existing] = { ...line, qty: Math.min(10, line.qty + qty) };
    } else {
      lines.push({ slug, optionId, qty });
    }
    set({ lines, open: true });
  },
  setQty(index: number, qty: number) {
    const lines = state.lines
      .map((l, i) => (i === index ? { ...l, qty: Math.min(10, qty) } : l))
      .filter((l) => l.qty > 0);
    set({ lines });
  },
  clear() {
    set({ lines: [] });
  },
  open() {
    set({ open: true });
  },
  close() {
    set({ open: false });
  },
};

/** Cart lines joined with their product and option, for display. */
export function detailed(lines: CartLine[]) {
  return lines.flatMap((line, index) => {
    const product = findProduct(line.slug);
    const option = product?.options.find((o) => o.id === line.optionId);
    return product && option ? [{ ...line, index, product, option, total: option.price * line.qty }] : [];
  });
}
