import type { Locale } from "@/i18n/config";

type L = Record<Locale, string>;

// The store's details. These are the defaults; the admin panel saves changes in
// the database (Settings → Store) and getStoreSettings() returns them merged.

export interface StoreSettings {
  name: string;
  email: string;
  bespokeEmail: string;
  /** International format, digits only. */
  whatsapp: string;
  instagram: string;
  tiktok: string;
  youtube: string;
  company: string;
  city: L;
  currency: string;
  /** Flat shipping price in euros; 0 = free. */
  shippingFee: number;
  returnDays: number;
  /** Business days to paint a watch after the order. */
  buildDaysMin: number;
  buildDaysMax: number;
  /** Deposit for bespoke commissions, percent. */
  depositPercent: number;
  /** Warn when a limited product has this many pieces or fewer. */
  lowStock: number;
  /** Production board columns. */
  stages: string[];
}

export const STORE: StoreSettings = {
  name: "Nanudi",
  email: "hola@nanudi.com",
  bespokeEmail: "hola@nanudi.com",
  // Placeholder: your WhatsApp number in international format, digits only.
  whatsapp: "34600000000",
  instagram: "https://www.instagram.com/",
  tiktok: "https://www.tiktok.com/",
  youtube: "https://www.youtube.com/",
  company: "Nanudi",
  city: { es: "Hecho a mano en España", en: "Handmade in Spain" },
  currency: "eur",
  shippingFee: 0,
  returnDays: 14,
  buildDaysMin: 5,
  buildDaysMax: 7,
  depositPercent: 50,
  lowStock: 3,
  stages: ["Cola", "Diseño", "Pintura", "Barniz y secado", "Prueba 24 h", "Empaquetado"],
};

/** "5 a 7 días laborables" / "5 to 7 business days". */
export function buildDaysText(s: Pick<StoreSettings, "buildDaysMin" | "buildDaysMax">, lang: Locale) {
  return lang === "es" ? `${s.buildDaysMin} a ${s.buildDaysMax} días laborables` : `${s.buildDaysMin} to ${s.buildDaysMax} business days`;
}

/** Homepage content edited in the admin panel (Marketing → Homepage). */
export interface HomepageSettings {
  hero: { eyebrow: L; title: L; cta: L; href: string; image?: string; product?: string }[];
  /** Product shown in the big "featured" block. */
  featured: string;
  /** Products in the "favorites" carousel. */
  favorites: string[];
}

export const HOMEPAGE: HomepageSettings = {
  hero: [
    { eyebrow: { es: "Edición limitada", en: "Limited Edition" }, title: { es: "Raijin", en: "Raijin" }, cta: { es: "Descubrir", en: "Discover" }, href: "/products/raijin", product: "raijin" },
    { eyebrow: { es: "Temporada de regalos", en: "Gift Season" }, title: { es: "Hasta un 20% de descuento", en: "Up to 20% off" }, cta: { es: "Descubrir", en: "Discover" }, href: "/collections/gifts" },
    { eyebrow: { es: "A medida", en: "Bespoke" }, title: { es: "Tu anime, pintado a mano", en: "Your anime, painted by hand" }, cta: { es: "Empezar", en: "Start" }, href: "/pages/bespoke" },
  ],
  featured: "raijin",
  favorites: ["raijin", "sakura-yume", "kurogane", "kizuna", "mochi", "enso", "tsuki", "neko-cafe", "titan-09"],
};
