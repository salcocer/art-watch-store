// The catalog the database starts with. On first run, src/db/seed.ts copies
// these products and collections into the database; after that, edit them in
// the admin panel (/admin/products), not here.

import type { ArtJson, CollectionRule } from "../schema";
import { MORE_WATCHES } from "./more-watches";

type L = { es: string; en: string };

export interface SeedProduct {
  slug: string;
  name: string;
  kind: "watch" | "strap" | "storage";
  theme?: string;
  tag?: "unique" | "limited";
  badges?: string[];
  forHer?: boolean;
  /** Whole euros. */
  price: number;
  compareAt?: number;
  stock?: number;
  edition?: number;
  tagline: L;
  description: L;
  photos?: string[];
  art: ArtJson;
  /** Starts hidden from the shop until it's published in the admin panel. */
  draft?: boolean;
}

export interface SeedCollection {
  slug: string;
  title: L;
  description: L;
  rule: CollectionRule;
  art: ArtJson;
  banner?: string;
}

const T = {
  shonen: { pattern: "speedlines", colors: ["#ffd23f", "#f16235", "#1a0f0a"] },
  shojo: { pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#5b2a4a"] },
  mecha: { pattern: "mecha", colors: ["#40bec1", "#2b5d8a", "#0b1a2b"] },
  kawaii: { pattern: "kawaii", colors: ["#fff4c2", "#ffb3c7", "#b9e6f0"] },
  minimal: { pattern: "enso", colors: ["#111111", "#9a9a9a", "#f4f1ea"] },
  anime: { pattern: "speedlines", colors: ["#ffd23f", "#40bec1", "#124370"] },
  nature: { pattern: "waves", colors: ["#e9f4f2", "#6fae7b", "#2b5d4a"] },
} satisfies Record<string, ArtJson>;

// Example designs on the two base models: a slim watch with a brown leather strap,
// and a steel watch with a fluted bezel and bracelet. Photos are mockups made from
// the artwork in /marketing; replace them with photos of the finished watches.
const LEATHER = { es: "Caja fina de acero con correa de piel marrón.", en: "Slim steel case on a brown leather strap." };
const STEEL = { es: "Caja de acero con bisel estriado y brazalete de acero.", en: "Steel case with a fluted bezel and steel bracelet." };
// The five standard photos, in slot order (see src/lib/photo-slots.ts).
const photos = (slug: string) =>
  ["1-banner", "detalle", "ilustracion", "muneca", "muneca-2"].map((f) => `/images/products/${slug}/${f}.jpg`);

// Placeholder products: replace names, prices, text and photos with your own.
export const SEED_PRODUCTS: SeedProduct[] = [
  {
    slug: "satori",
    name: "Satori",
    kind: "watch",
    theme: "anime",
    badges: ["new"],
    price: 149,
    tagline: { es: "Un kanji y un salto mortal", en: "One kanji, one somersault" },
    description: {
      es: `Naranja intenso, el kanji 悟 en el centro y un pequeño luchador dando una voltereta hacia las 7. ${STEEL.es}`,
      en: `Bold orange, the kanji 悟 at the centre and a little fighter flipping towards 7 o'clock. ${STEEL.en}`,
    },
    photos: photos("satori"),
    art: { pattern: "speedlines", colors: ["#ffffff", "#f39a1e", "#1a0f0a"], finish: "steel" },
  },
  {
    slug: "boken",
    name: "Bōken",
    kind: "watch",
    theme: "anime",
    badges: ["new"],
    price: 129,
    tagline: { es: "Un sombrero de paja y todo el mar por delante", en: "A straw hat and the whole sea ahead" },
    description: {
      es: `Un sombrero de paja sobre fondo negro: la mirada escondida, la aventura a punto de empezar. ${LEATHER.es}`,
      en: `A straw hat on black: eyes hidden, the adventure about to begin. ${LEATHER.en}`,
    },
    photos: photos("boken"),
    art: { pattern: "speedlines", colors: ["#f2c14e", "#c0392b", "#0d0d0d"], finish: "steel" },
  },
  {
    slug: "kage",
    name: "Kage",
    kind: "watch",
    theme: "anime",
    price: 149,
    tagline: { es: "Silencioso como una sombra", en: "Silent as a shadow" },
    description: {
      es: `Un perfil afilado en azules y grises, como recortado en papel. Para quien prefiere no hacer ruido. ${STEEL.es}`,
      en: `A sharp profile in blues and greys, as if cut from paper. For those who'd rather not make a sound. ${STEEL.en}`,
    },
    photos: photos("kage"),
    art: { pattern: "speedlines", colors: ["#c9d3e0", "#5b7394", "#1c2533"], finish: "steel" },
  },
  {
    slug: "inyo",
    name: "In'yō",
    kind: "watch",
    theme: "anime",
    badges: ["new"],
    price: 129,
    tagline: { es: "Dos mitades, un solo guerrero", en: "Two halves, one warrior" },
    description: {
      es: `Un guerrero chibi partido en dos: pelo azul a un lado, rosa al otro. El reloj más divertido de la colección. ${LEATHER.es}`,
      en: `A chibi warrior split down the middle: blue hair on one side, pink on the other. The most fun watch in the collection. ${LEATHER.en}`,
    },
    photos: photos("inyo"),
    art: { pattern: "speedlines", colors: ["#7fe3ff", "#ff6fb1", "#3a1f5c"], finish: "steel" },
  },
  {
    slug: "bakuhatsu",
    name: "Bakuhatsu",
    kind: "watch",
    theme: "anime",
    price: 159,
    tagline: { es: "Una explosión en cada segundo", en: "An explosion in every second" },
    description: {
      es: `Un héroe en pleno salto sobre amarillo puro, con el pelo en llamas. ${STEEL.es}`,
      en: `A hero mid-leap on pure yellow, hair on fire. ${STEEL.en}`,
    },
    photos: photos("bakuhatsu"),
    art: { pattern: "speedlines", colors: ["#fff1d6", "#f5b031", "#1f3b2a"], finish: "steel" },
  },
  {
    slug: "midori",
    name: "Midori",
    kind: "watch",
    theme: "nature",
    badges: ["new"],
    price: 119,
    tagline: { es: "Un bosque en tu muñeca", en: "A forest on your wrist" },
    description: {
      es: `Hojas de helecho en verde profundo, como mirar el suelo del bosque después de la lluvia. ${LEATHER.es}`,
      en: `Fern leaves in deep green, like looking at the forest floor after the rain. ${LEATHER.en}`,
    },
    photos: photos("midori"),
    art: { pattern: "waves", colors: ["#a8e0a0", "#2e8b57", "#0f3d24"], finish: "steel" },
  },
  {
    slug: "hanazono",
    name: "Hanazono",
    kind: "watch",
    theme: "nature",
    forHer: true,
    price: 119,
    tagline: { es: "Un jardín que nunca se marchita", en: "A garden that never wilts" },
    description: {
      es: `Cientos de flores rosas y una mariposa escondida cerca de las 4. ¿La encuentras? ${LEATHER.es}`,
      en: `Hundreds of pink flowers and a butterfly hiding near 4 o'clock. Can you spot it? ${LEATHER.en}`,
    },
    photos: photos("hanazono"),
    art: { pattern: "sakura", colors: ["#ffe3ec", "#e75a8c", "#5b2a4a"], finish: "steel" },
  },
  {
    slug: "kagami",
    name: "Kagami",
    kind: "watch",
    theme: "nature",
    badges: ["new"],
    price: 139,
    tagline: { es: "Montañas que se miran en el lago", en: "Mountains mirrored in the lake" },
    description: {
      es: `Picos nevados reflejados en un lago en calma, en azules suaves. El paisaje más sereno de la colección. ${STEEL.es}`,
      en: `Snowy peaks reflected in a still lake, in soft blues. The calmest landscape in the collection. ${STEEL.en}`,
    },
    photos: photos("kagami"),
    art: { pattern: "waves", colors: ["#e6eef6", "#7fa6c9", "#2b4a6b"], finish: "steel" },
  },
  {
    slug: "sora",
    name: "Sora",
    kind: "watch",
    theme: "nature",
    price: 119,
    tagline: { es: "Siempre hace buen tiempo", en: "Always fair weather" },
    description: {
      es: `Un cielo turquesa y una nube blanca subiendo desde las 6. Un día de verano que no se acaba. ${LEATHER.es}`,
      en: `A turquoise sky and a white cloud rising from 6 o'clock. A summer day that never ends. ${LEATHER.en}`,
    },
    photos: photos("sora"),
    art: { pattern: "waves", colors: ["#ffffff", "#2bb3c0", "#0f6e7a"], finish: "steel" },
  },
  {
    slug: "yuyake",
    name: "Yūyake",
    kind: "watch",
    theme: "nature",
    price: 139,
    tagline: { es: "La hora dorada, a todas horas", en: "Golden hour, all day long" },
    description: {
      es: `Nubes de atardecer en coral y malva. Cada vez que miras la hora, se pone el sol. ${STEEL.es}`,
      en: `Sunset clouds in coral and mauve. Every time you check the time, the sun goes down. ${STEEL.en}`,
    },
    photos: photos("yuyake"),
    art: { pattern: "cosmos", colors: ["#ffc59e", "#d9705a", "#3b3550"], finish: "steel" },
  },
  {
    slug: "aozora",
    name: "Aozora",
    kind: "watch",
    theme: "nature",
    price: 129,
    tagline: { es: "Un cielo despejado en la muñeca", en: "A clear sky on your wrist" },
    description: {
      es: `Un cielo turquesa y nubes blancas que suben desde las 6, sin números: solo las agujas y NANUDI. Para quien siempre mira hacia arriba. ${STEEL.es}`,
      en: `A turquoise sky and white clouds rising from 6 o'clock, with no numerals: just the hands and NANUDI. For anyone who always looks up. ${STEEL.en}`,
    },
    photos: ["1-banner", "5", "4", "2", "3"].map((f) => `/images/products/aozora/${f}.jpg`),
    art: { pattern: "waves", colors: ["#ffffff", "#2bb3c0", "#0f6e7a"], finish: "steel" },
    draft: true,
  },
  {
    slug: "strap-nylon-black",
    name: "Correa Nylon Negra",
    kind: "strap",
    price: 19,
    tagline: { es: "Para cualquier reloj Nanudi", en: "Fits every Nanudi watch" },
    description: { es: "Nylon trenzado, 20 mm, cierre de acero.", en: "Woven nylon, 20 mm, steel buckle." },
    art: { pattern: "enso", colors: ["#2a2a2a", "#111111", "#f9f9f9"] },
  },
  {
    slug: "strap-sakura",
    name: "Correa Sakura",
    kind: "strap",
    price: 24,
    tagline: { es: "Rosa cerezo, cierre dorado", en: "Cherry pink, gold buckle" },
    description: { es: "Caucho suave, 20 mm, cierre dorado.", en: "Soft rubber, 20 mm, gold buckle." },
    art: { pattern: "sakura", colors: ["#f6b8cc", "#e28aa8", "#f9f9f9"] },
  },
  {
    slug: "strap-rubber-teal",
    name: "Correa Caucho Turquesa",
    kind: "strap",
    price: 24,
    tagline: { es: "Para el día a día", en: "For every day" },
    description: { es: "Caucho FKM, 20 mm, cambio rápido.", en: "FKM rubber, 20 mm, quick release." },
    art: { pattern: "mecha", colors: ["#40bec1", "#2a9396", "#f9f9f9"] },
  },
  {
    slug: "travel-case",
    name: "Estuche de Viaje",
    kind: "storage",
    price: 39,
    tagline: { es: "Lleva tu reloj a todas partes", en: "Take your watch everywhere" },
    description: { es: "Estuche rígido para un reloj, forrado de terciopelo.", en: "Hard case for one watch, lined with velvet." },
    art: { pattern: "enso", colors: ["#124370", "#0b2b48", "#f9f9f9"] },
  },
  {
    slug: "box-three",
    name: "Caja para 3 Relojes",
    kind: "storage",
    compareAt: 69,
    price: 59,
    tagline: { es: "Tu colección, expuesta", en: "Your collection, on display" },
    description: { es: "Caja con tapa de cristal y tres cojines.", en: "A glass-lid box with three cushions." },
    art: { pattern: "enso", colors: ["#f16235", "#c44a24", "#f9f9f9"] },
  },
  ...MORE_WATCHES,
];

export const SEED_COLLECTIONS: SeedCollection[] = [
  {
    slug: "all",
    title: { es: "Todos los relojes", en: "All Watches" },
    description: {
      es: "Cada esfera es una ilustración impresa: anime y color en tu muñeca.",
      en: "Every dial is a printed illustration: anime and color on your wrist.",
    },
    rule: { type: "kind", value: "watch" },
    art: T.shonen,
  },
  {
    slug: "minimal",
    title: { es: "Minimal", en: "Minimal" },
    description: { es: "Un solo trazo. Nada más.", en: "One stroke. Nothing more." },
    rule: { type: "theme", value: "minimal" },
    art: T.minimal,
    banner: "/images/collections/minimal-mountains.jpg",
  },
  {
    slug: "anime",
    title: { es: "Anime", en: "Anime" },
    description: { es: "Héroes, rivales y aventuras en la esfera.", en: "Heroes, rivals and adventures on the dial." },
    rule: { type: "theme", value: "anime" },
    art: T.anime,
    banner: "/images/collections/anime.jpg",
  },
  {
    slug: "nature",
    title: { es: "Naturaleza", en: "Nature" },
    description: { es: "Bosques, flores, montañas y cielos.", en: "Forests, flowers, mountains and skies." },
    rule: { type: "theme", value: "nature" },
    art: T.nature,
    banner: "/images/collections/nature-clouds.jpg",
  },
  {
    slug: "unique-pieces",
    title: { es: "Piezas únicas", en: "One-of-One Pieces" },
    description: {
      es: "Relojes que solo existen una vez. Cuando se venden, no se vuelven a hacer.",
      en: "Watches that exist only once. When they sell, they're never made again.",
    },
    rule: { type: "tag", value: "unique" },
    art: { pattern: "speedlines", colors: ["#fff1d6", "#e02b20", "#2a0a08"] },
  },
  {
    slug: "limited-edition",
    title: { es: "Edición limitada", en: "Limited Edition" },
    description: {
      es: "Series cortas y numeradas a mano. Coleccionables desde el primer día.",
      en: "Short runs, numbered by hand. Collectible from day one.",
    },
    rule: { type: "tag", value: "limited" },
    art: T.mecha,
  },
  {
    slug: "for-her",
    title: { es: "Para ella", en: "For Her" },
    description: {
      es: "Esferas delicadas, cajas pequeñas y mucho color, elegidos para ella.",
      en: "Delicate dials, petite cases and plenty of color, chosen for her.",
    },
    rule: { type: "for-her" },
    art: T.shojo,
  },
  {
    slug: "gifts",
    title: { es: "Temporada de regalos", en: "Gift Season" },
    description: {
      es: "Los regalos que nadie más va a hacer, con descuento por tiempo limitado.",
      en: "The gifts nobody else will give, discounted for a limited time.",
    },
    rule: { type: "sale" },
    art: { pattern: "cosmos", colors: ["#ffd23f", "#40bec1", "#124370"] },
  },
  {
    slug: "accessories",
    title: { es: "Accesorios", en: "Accessories" },
    description: { es: "Correas y estuches para tus relojes Nanudi.", en: "Straps and cases for your Nanudi watches." },
    rule: { type: "not-kind", value: "watch" },
    art: T.mecha,
  },
  {
    slug: "straps",
    title: { es: "Correas", en: "Straps" },
    description: { es: "Cambia de estilo en diez segundos.", en: "Change your style in ten seconds." },
    rule: { type: "kind", value: "strap" },
    art: T.shojo,
  },
  {
    slug: "storage",
    title: { es: "Estuches", en: "Watch Storage" },
    description: { es: "Guarda y luce tu colección.", en: "Keep and show off your collection." },
    rule: { type: "kind", value: "storage" },
    art: T.mecha,
  },
];
