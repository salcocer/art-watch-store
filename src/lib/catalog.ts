// Everything you'll want to edit day to day lives in this file:
// the store name, contact details, collections and products.
//
// The cart reads prices from here to show totals, but checkout always
// recomputes them on the server from this file, never from the browser.

export type CaseFinish = "steel" | "gold" | "black";
export type ArtPattern = "waves" | "cosmos" | "botanical" | "sunset" | "koi" | "marble" | "mosaic";

export interface Art {
  pattern: ArtPattern;
  /** Three colors: highlight, mid tone, background. */
  colors: [string, string, string];
}

export interface ProductOption {
  id: string;
  label: string;
  case: CaseFinish;
  /** Whole units of STORE.currency. */
  price: number;
}

export interface Product {
  slug: string;
  name: string;
  collection: string;
  kind: "edition" | "bespoke";
  blurb: string;
  description: string;
  options: ProductOption[];
  art: Art;
  /** Shown struck through next to the price, as a sale. */
  compareAt?: number;
  badge?: "New" | "Bestseller" | "Limited";
  /** Numbered run size for limited editions. */
  edition?: number;
}

export interface Collection {
  slug: string;
  name: string;
  blurb: string;
  art: Art;
}

export const STORE = {
  name: "Dial Atelier",
  tagline: "Hand-painted watches, one wrist at a time.",
  email: "hello@example.com",
  instagram: "https://www.instagram.com/",
  tiktok: "https://www.tiktok.com/",
  // Stripe currency code. Every price in this file is in this currency.
  currency: "usd",
  // Placeholder amounts: set your real shipping fee and free-shipping threshold.
  shippingFee: 15,
  freeShippingOver: 150,
  returnDays: 14,
  buildDays: "5 to 7",
};

// Base watches every design can be painted on.
const BASES = {
  steel: { id: "steel-38", label: "Steel · 38 mm · mesh strap", case: "steel" },
  gold: { id: "gold-38", label: "Gold tone · 38 mm · leather strap", case: "gold" },
  black: { id: "black-40", label: "Black · 40 mm · rubber strap", case: "black" },
} as const;

function options(steel: number, gold?: number, black?: number): ProductOption[] {
  const list: ProductOption[] = [{ ...BASES.steel, price: steel }];
  if (gold) list.push({ ...BASES.gold, price: gold });
  if (black) list.push({ ...BASES.black, price: black });
  return list;
}

export const COLLECTIONS: Collection[] = [
  { slug: "ocean", name: "Ocean", blurb: "Tides, swells and deep water.", art: { pattern: "waves", colors: ["#e9f4f2", "#3f8fa6", "#123c52"] } },
  { slug: "cosmos", name: "Cosmos", blurb: "Night skies and far-off orbits.", art: { pattern: "cosmos", colors: ["#f5d68a", "#6b5bd6", "#14122b"] } },
  { slug: "botanical", name: "Botanical", blurb: "Leaves, ferns and garden light.", art: { pattern: "botanical", colors: ["#2f6b4a", "#7fae7a", "#efe6d2"] } },
  { slug: "horizons", name: "Horizons", blurb: "Sunsets over hills and dunes.", art: { pattern: "sunset", colors: ["#ffd27a", "#e0674a", "#4a2747"] } },
  { slug: "koi-pond", name: "Koi Pond", blurb: "Fish circling in still water.", art: { pattern: "koi", colors: ["#f2f0ea", "#e2632f", "#1d4f63"] } },
  { slug: "abstract", name: "Abstract", blurb: "Marbling, mosaic and pure color.", art: { pattern: "marble", colors: ["#f3efe8", "#b98b5e", "#1c1c1c"] } },
];

// Placeholder designs: swap in your own names, prices and art.
export const PRODUCTS: Product[] = [
  {
    slug: "tide-line",
    name: "Tide Line",
    collection: "ocean",
    kind: "edition",
    badge: "Bestseller",
    blurb: "Layered swells in sea glass and slate.",
    description: "Each wave is painted in thin layers, so the dial shifts as light moves across it. Signed and numbered on the caseback.",
    options: options(189, 229, 199),
    art: { pattern: "waves", colors: ["#e9f4f2", "#3f8fa6", "#123c52"] },
  },
  {
    slug: "undertow",
    name: "Undertow",
    collection: "ocean",
    kind: "edition",
    badge: "Limited",
    edition: 30,
    blurb: "Deep water, almost black, with a single bright crest.",
    description: "A darker take on our wave dial. Thirty pieces, each painted from the same sketch and each slightly different.",
    options: options(209, 249),
    art: { pattern: "waves", colors: ["#9fe3d8", "#1d5d74", "#06202c"] },
  },
  {
    slug: "night-orbit",
    name: "Night Orbit",
    collection: "cosmos",
    kind: "edition",
    badge: "Bestseller",
    blurb: "A ringed planet hanging in a violet sky.",
    description: "Hand-dotted stars over a violet wash, with a gold-leaf planet at four o'clock.",
    options: options(199, 239, 209),
    art: { pattern: "cosmos", colors: ["#f5d68a", "#6b5bd6", "#14122b"] },
  },
  {
    slug: "stardust",
    name: "Stardust",
    collection: "cosmos",
    kind: "edition",
    badge: "New",
    blurb: "Midnight blue scattered with silver.",
    description: "Hundreds of tiny painted stars, no two dials alike.",
    options: options(179, undefined, 189),
    art: { pattern: "cosmos", colors: ["#e8eef7", "#2f5fa8", "#0b1630"] },
  },
  {
    slug: "fern-study",
    name: "Fern Study",
    collection: "botanical",
    kind: "edition",
    blurb: "Pressed-fern greens on warm paper white.",
    description: "Inspired by botanical sketchbooks. Painted leaf by leaf with a fine brush.",
    options: options(189, 229),
    art: { pattern: "botanical", colors: ["#2f6b4a", "#7fae7a", "#efe6d2"] },
  },
  {
    slug: "monstera",
    name: "Monstera",
    collection: "botanical",
    kind: "edition",
    compareAt: 219,
    blurb: "Big tropical leaves on deep forest green.",
    description: "Bold leaves layered over a dark ground, finished with a soft satin varnish.",
    options: options(169, 209, 179),
    art: { pattern: "botanical", colors: ["#a7d08c", "#3f7d4f", "#143022"] },
  },
  {
    slug: "last-light",
    name: "Last Light",
    collection: "horizons",
    kind: "edition",
    badge: "Bestseller",
    blurb: "The minute the sun drops behind the hills.",
    description: "Warm gradient sky over three layers of hills, with a gold sun at twelve.",
    options: options(189, 229, 199),
    art: { pattern: "sunset", colors: ["#ffd27a", "#e0674a", "#4a2747"] },
  },
  {
    slug: "desert-hour",
    name: "Desert Hour",
    collection: "horizons",
    kind: "edition",
    badge: "New",
    blurb: "Sand dunes in late afternoon heat.",
    description: "Soft ochres and dusty pinks, painted to look like heat haze.",
    options: options(179, 219),
    art: { pattern: "sunset", colors: ["#fff0c9", "#d9925b", "#8a4b3a"] },
  },
  {
    slug: "koi-pair",
    name: "Koi Pair",
    collection: "koi-pond",
    kind: "edition",
    badge: "Limited",
    edition: 25,
    blurb: "Two koi circling the hands.",
    description: "Two fish chase each other around the center of the dial. Twenty-five pieces.",
    options: options(219, 259, 229),
    art: { pattern: "koi", colors: ["#f2f0ea", "#e2632f", "#1d4f63"] },
  },
  {
    slug: "jade-koi",
    name: "Jade Koi",
    collection: "koi-pond",
    kind: "edition",
    compareAt: 229,
    blurb: "White and gold koi in jade water.",
    description: "A pale pond with white-and-gold fish, finished with a pearl varnish.",
    options: options(189, 229),
    art: { pattern: "koi", colors: ["#fffaf0", "#d6a640", "#3e7a6a"] },
  },
  {
    slug: "marble-run",
    name: "Marble Run",
    collection: "abstract",
    kind: "edition",
    blurb: "Ink marbling in cream, bronze and black.",
    description: "Every dial is marbled in a single pour, so yours is the only one like it.",
    options: options(169, 209, 179),
    art: { pattern: "marble", colors: ["#f3efe8", "#b98b5e", "#1c1c1c"] },
  },
  {
    slug: "mosaic",
    name: "Mosaic",
    collection: "abstract",
    kind: "edition",
    badge: "New",
    blurb: "Hand-masked triangles in terracotta and teal.",
    description: "Each triangle is masked and painted on its own. It takes us a full day per dial.",
    options: options(199, undefined, 209),
    art: { pattern: "mosaic", colors: ["#f0e2c8", "#d0643f", "#255c63"] },
  },
  {
    slug: "bespoke",
    name: "Bespoke Commission",
    collection: "bespoke",
    kind: "bespoke",
    blurb: "Your idea, painted by hand on the watch you choose.",
    description:
      "Tell us your idea at checkout: a pet, a place, a favorite painting, a color story. We send you a sketch within three days, then paint it once you approve. The price covers the watch, the design and the painting.",
    options: options(290, 330, 300),
    art: { pattern: "marble", colors: ["#fdf6ea", "#c8553d", "#2a1f1a"] },
  },
];

export const findProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const findCollection = (slug: string) => COLLECTIONS.find((c) => c.slug === slug);
export const editions = () => PRODUCTS.filter((p) => p.kind === "edition");

/** Formats a whole amount in the store currency, e.g. "$189". */
export function money(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: STORE.currency.toUpperCase(),
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function shippingFor(subtotal: number): number {
  return subtotal >= STORE.freeShippingOver ? 0 : STORE.shippingFee;
}

export const FAQS: { q: string; a: string }[] = [
  {
    q: "Is every watch really painted by hand?",
    a: "Yes. Every dial is painted by hand with fine brushes and sealed with a clear varnish. Small differences between pieces are part of the work.",
  },
  {
    q: "How long until my watch ships?",
    a: `We paint each watch after you order it, which takes ${STORE.buildDays} business days. Bespoke commissions take two to three weeks, including the sketch you approve.`,
  },
  {
    q: "Does the watch still work normally?",
    a: "Completely. We use new quartz movements and test every watch for 24 hours before it ships.",
  },
  {
    q: "Do you ship worldwide?",
    a: `Yes, with tracking. Shipping is a flat ${money(STORE.shippingFee)}, and free on orders over ${money(STORE.freeShippingOver)}.`,
  },
  {
    q: "Can I return it?",
    a: `Editions can be returned within ${STORE.returnDays} days of delivery, unworn. Bespoke pieces are made just for you, so they can't be returned, but we'll fix anything that isn't right.`,
  },
  {
    q: "Is it a good gift?",
    a: "It's our favorite gift. Every order arrives in a gift box, and you can add a note at checkout.",
  },
];
