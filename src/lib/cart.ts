"use client";

import { useSyncExternalStore } from "react";
import type { Catalog } from "./catalog";
import type { CartLine } from "./schemas";
import { track } from "./track";

// The cart lives in the browser (saved to localStorage), together with the
// cart drawer's and search window's open state, and recently viewed products.

interface State {
  lines: CartLine[];
  recent: string[];
  cartOpen: boolean;
  searchOpen: boolean;
  /** False until the saved cart has been read from localStorage. */
  ready: boolean;
}

const CART_KEY = "nanudi-cart";
const RECENT_KEY = "nanudi-recent";
const TOKEN_KEY = "nanudi-cart-token";
const EMPTY: State = { lines: [], recent: [], cartOpen: false, searchOpen: false, ready: false };
let state: State = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
  } catch {
    return fallback; // Private mode or corrupted data.
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage unavailable: still works for this visit.
  }
}

function load() {
  if (loaded) return;
  loaded = true;
  // Lines for products that were removed are skipped when shown (cartItems).
  const lines = read<CartLine[]>(CART_KEY, []);
  const recent = read<string[]>(RECENT_KEY, []);
  state = { ...state, lines, recent, ready: true };
}

function set(next: Partial<State>) {
  state = { ...state, ...next };
  if (next.lines) write(CART_KEY, state.lines);
  if (next.recent) write(RECENT_KEY, state.recent);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  if (!loaded) {
    load();
    queueMicrotask(() => listeners.forEach((l) => l()));
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useStore() {
  return useSyncExternalStore(subscribe, () => state, () => EMPTY);
}

export const store = {
  add(slug: string, qty = 1, open = true) {
    load();
    track("add_to_cart", slug);
    const lines = [...state.lines];
    const i = lines.findIndex((l) => l.slug === slug);
    if (i >= 0) lines[i] = { slug, qty: Math.min(10, lines[i]!.qty + qty) };
    else lines.push({ slug, qty });
    set({ lines, cartOpen: open || state.cartOpen, searchOpen: false });
  },
  setQty(slug: string, qty: number) {
    const lines = state.lines.map((l) => (l.slug === slug ? { ...l, qty: Math.min(10, qty) } : l)).filter((l) => l.qty > 0);
    set({ lines });
  },
  clear() {
    set({ lines: [] });
    // A paid cart is done: the next one gets a new id.
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {}
  },
  openCart: () => set({ cartOpen: true, searchOpen: false }),
  closeCart: () => set({ cartOpen: false }),
  openSearch: () => set({ searchOpen: true, cartOpen: false }),
  closeSearch: () => set({ searchOpen: false }),
  viewed(slug: string) {
    load();
    set({ recent: [slug, ...state.recent.filter((s) => s !== slug)].slice(0, 8) });
  },
  clearRecent: () => set({ recent: [] }),
};

/** This browser's cart id, sent with checkout so a new checkout replaces the cart's last one. */
export function cartToken(): string {
  let token: string | null = null;
  try {
    token = localStorage.getItem(TOKEN_KEY);
  } catch {}
  if (!token || !/^[A-Za-z0-9_-]{16,64}$/.test(token)) {
    token = crypto.randomUUID().replace(/-/g, "");
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {}
  }
  return token;
}

/** Cart lines joined with their products, for display. */
export function cartItems(lines: CartLine[], catalog: Catalog) {
  return lines.flatMap((line) => {
    const product = catalog.find(line.slug);
    return product ? [{ ...line, product, total: product.price * line.qty }] : [];
  });
}
