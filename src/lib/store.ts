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
  facebook: string;
  tiktok: string;
  youtube: string;
  company: string;
  city: L;
  currency: string;
  /** Flat shipping price in euros; 0 = free. */
  shippingFee: number;
  returnDays: number;
  /** Business days to make a watch after the order. */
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
  email: "team@nanudi.es",
  bespokeEmail: "team@nanudi.es",
  // Placeholder: your WhatsApp number in international format, digits only.
  whatsapp: "34600000000",
  instagram: "https://www.instagram.com/nanudi_shop/",
  facebook: "https://www.facebook.com/profile.php?id=61597323325383",
  tiktok: "https://www.tiktok.com/@nanudi_shop",
  youtube: "https://www.youtube.com/",
  company: "Nanudi",
  city: { es: "Desde España", en: "From Spain" },
  currency: "eur",
  shippingFee: 0,
  returnDays: 14,
  buildDaysMin: 5,
  buildDaysMax: 7,
  depositPercent: 50,
  lowStock: 3,
  stages: ["Cola", "Diseño", "Pintura", "Barniz y secado", "Prueba 24 h", "Empaquetado"],
};

/** True when a social link is a real profile: not empty and not the network's home page. */
export function hasProfile(url: string | undefined, homePage: string) {
  const clean = (u: string) => u.trim().replace(/\/+$/, "").toLowerCase();
  const u = clean(url ?? "");
  return u !== "" && u !== clean(homePage);
}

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
    { eyebrow: { es: "Colección Anime", en: "Anime Collection" }, title: { es: "Satori", en: "Satori" }, cta: { es: "Descubrir", en: "Discover" }, href: "/products/satori", product: "satori" },
    { eyebrow: { es: "Colección Naturaleza", en: "Nature Collection" }, title: { es: "Midori", en: "Midori" }, cta: { es: "Descubrir", en: "Discover" }, href: "/products/midori", product: "midori" },
    { eyebrow: { es: "A medida", en: "Bespoke" }, title: { es: "Tu anime, en tu reloj", en: "Your anime, on your watch" }, cta: { es: "Empezar", en: "Start" }, href: "/pages/bespoke" },
  ],
  featured: "satori",
  favorites: ["satori", "midori", "kage", "hanazono", "bakuhatsu", "sora", "boken", "kagami", "inyo", "yuyake"],
};
