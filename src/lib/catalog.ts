// Everything you'll edit day to day lives here: store details, collections and
// products. Text that customers read has a Spanish (es) and English (en) version.
//
// The cart reads prices from this file to show totals, but checkout always
// recomputes them on the server from this file, never from the browser.

import type { Locale } from "@/i18n/config";

export type L = Record<Locale, string>;

export type ArtPattern = "speedlines" | "sakura" | "mecha" | "kawaii" | "enso" | "waves" | "cosmos";
export type CaseShape = "round" | "octagon";
export type CaseFinish = "steel" | "gold" | "black" | "white";

/** Placeholder artwork, drawn until real photos are added. */
export interface Art {
  pattern: ArtPattern;
  /** Highlight, mid tone, background. */
  colors: [string, string, string];
  shape?: CaseShape;
  finish?: CaseFinish;
}

export type ProductTag = "unique" | "limited";
export type Badge = "new" | "soldOut" | "signUp";

export interface Product {
  slug: string;
  name: string;
  kind: "watch" | "strap" | "storage";
  /** Theme collection: shonen, shojo, mecha, kawaii, minimal, anime or nature. */
  theme?: string;
  tag?: ProductTag;
  badges?: Badge[];
  forHer?: boolean;
  /** Whole euros. */
  price: number;
  /** Shown struck through; puts the product in the gift-season sale. */
  compareAt?: number;
  /** Pieces left; 0 shows "sold out". Leave out for made to order. */
  stock?: number;
  /** Numbered run size for limited editions. */
  edition?: number;
  tagline: L;
  description: L;
  /** Real photos in /public/images/products/<slug>/, 1:1, 2000×2000. The first is the main shot. */
  photos?: string[];
  art: Art;
}

export interface Collection {
  slug: string;
  title: L;
  description: L;
  /** Picks the products in this collection. */
  filter: (p: Product) => boolean;
  art: Art;
  /** Banner photo, 2400×400. */
  banner?: string;
}

export const STORE = {
  name: "Nanudi",
  email: "hola@nanudi.com",
  bespokeEmail: "hola@nanudi.com",
  // Placeholder: your WhatsApp number in international format, digits only.
  whatsapp: "34600000000",
  instagram: "https://www.instagram.com/",
  tiktok: "https://www.tiktok.com/",
  youtube: "https://www.youtube.com/",
  company: "Nanudi",
  city: { es: "Hecho a mano en España", en: "Handmade in Spain" } as L,
  currency: "eur",
  // Shipping is free to every country in SHIP_COUNTRIES (src/lib/shipping.ts).
  shippingFee: 0,
  returnDays: 14,
  buildDays: { es: "5 a 7 días laborables", en: "5 to 7 business days" } as L,
};

const T = {
  shonen: { pattern: "speedlines", colors: ["#ffd23f", "#f16235", "#1a0f0a"] },
  shojo: { pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#5b2a4a"] },
  mecha: { pattern: "mecha", colors: ["#40bec1", "#2b5d8a", "#0b1a2b"] },
  kawaii: { pattern: "kawaii", colors: ["#fff4c2", "#ffb3c7", "#b9e6f0"] },
  minimal: { pattern: "enso", colors: ["#111111", "#9a9a9a", "#f4f1ea"] },
  anime: { pattern: "speedlines", colors: ["#ffd23f", "#40bec1", "#124370"] },
  nature: { pattern: "waves", colors: ["#e9f4f2", "#6fae7b", "#2b5d4a"] },
} satisfies Record<string, Art>;

// Example designs on the two base models: a slim watch with a brown leather strap,
// and a steel watch with a fluted bezel and bracelet. Photos are mockups made from
// the artwork in /marketing; replace them with photos of the finished watches.
const LEATHER = { es: "Caja fina de acero con correa de piel marrón.", en: "Slim steel case on a brown leather strap." };
const STEEL = { es: "Caja de acero con bisel estriado y brazalete de acero.", en: "Steel case with a fluted bezel and steel bracelet." };
const photos = (slug: string) => [`/images/products/${slug}/1.jpg`, `/images/products/${slug}/2.jpg`];

// Placeholder products: replace names, prices, text and photos with your own.
export const PRODUCTS: Product[] = [
  {
    slug: "raijin",
    name: "Raijin",
    kind: "watch",
    theme: "shonen",
    tag: "limited",
    badges: ["new"],
    edition: 25,
    price: 149,
    stock: 6,
    tagline: { es: "Un trueno en cada segundo", en: "Thunder in every second" },
    description: {
      es: "Líneas de velocidad, chispas doradas y un rayo que cruza la esfera de las 10 a las 4. Pintado a mano capa a capa y sellado con barniz protector.",
      en: "Speed lines, golden sparks and a lightning bolt crossing the dial from 10 to 4. Painted by hand layer by layer and sealed with a protective varnish.",
    },
    art: { ...T.shonen, shape: "octagon", finish: "black" },
  },
  {
    slug: "kizuna",
    name: "Kizuna",
    kind: "watch",
    theme: "shonen",
    tag: "unique",
    price: 179,
    stock: 1,
    tagline: { es: "Dos rivales, un mismo camino", en: "Two rivals, one road" },
    description: {
      es: "Dos siluetas enfrentadas sobre un cielo en llamas. Una pieza única: cuando se vende, no se vuelve a pintar.",
      en: "Two silhouettes face off under a burning sky. A one-of-one piece: once it sells, it's never painted again.",
    },
    art: { pattern: "speedlines", colors: ["#fff1d6", "#e02b20", "#2a0a08"], finish: "steel" },
  },
  {
    slug: "hanabi",
    name: "Hanabi",
    kind: "watch",
    theme: "shonen",
    badges: ["new"],
    price: 129,
    tagline: { es: "Fuegos artificiales sobre el río", en: "Fireworks over the river" },
    description: {
      es: "Explosiones de color sobre un azul noche, inspiradas en los festivales de verano. Cada estallido está pintado con un pincel de tres pelos.",
      en: "Bursts of color over night blue, inspired by summer festivals. Every burst is painted with a three-hair brush.",
    },
    art: { pattern: "cosmos", colors: ["#ffd23f", "#f16235", "#101a3a"], finish: "steel" },
  },
  {
    slug: "sakura-yume",
    name: "Sakura Yume",
    kind: "watch",
    theme: "shojo",
    tag: "limited",
    forHer: true,
    edition: 30,
    price: 139,
    stock: 9,
    tagline: { es: "Pétalos que no se caen nunca", en: "Petals that never fall" },
    description: {
      es: "Ramas de cerezo en flor sobre un rosa empolvado, con detalles en blanco perla. Caja de 36 mm, pensada para muñecas finas.",
      en: "Cherry blossom branches over dusty pink, with pearl-white details. A 36 mm case, made for slim wrists.",
    },
    art: { ...T.shojo, finish: "gold" },
  },
  {
    slug: "hoshi",
    name: "Hoshi",
    kind: "watch",
    theme: "shojo",
    forHer: true,
    badges: ["new"],
    price: 129,
    tagline: { es: "Una estrella para pedir deseos", en: "A star to wish on" },
    description: {
      es: "Constelaciones en lila y dorado, con una estrella fugaz que sigue a la aguja de los minutos.",
      en: "Constellations in lilac and gold, with a shooting star that follows the minute hand.",
    },
    art: { pattern: "cosmos", colors: ["#ffe08a", "#b48ae0", "#2b1d4a"], finish: "gold" },
  },
  {
    slug: "tsuki",
    name: "Tsuki",
    kind: "watch",
    theme: "shojo",
    tag: "unique",
    forHer: true,
    price: 169,
    stock: 1,
    tagline: { es: "La luna, siempre llena", en: "The moon, always full" },
    description: {
      es: "Una luna enorme sobre un mar de nubes rosas. Pieza única pintada en una sola sesión de seis horas.",
      en: "A huge moon over a sea of pink clouds. A one-of-one piece painted in a single six-hour session.",
    },
    art: { pattern: "sakura", colors: ["#fff6e0", "#e89ab8", "#3a2550"], finish: "white" },
  },
  {
    slug: "kurogane",
    name: "Kurogane",
    kind: "watch",
    theme: "mecha",
    tag: "limited",
    edition: 30,
    price: 159,
    stock: 4,
    tagline: { es: "Blindaje de acero, corazón de neón", en: "Steel armor, neon heart" },
    description: {
      es: "Paneles de blindaje, remaches y una línea turquesa que se ilumina bajo la luz. Inspirado en las cabinas de los robots gigantes.",
      en: "Armor panels, rivets and a turquoise line that glows under light. Inspired by the cockpits of giant robots.",
    },
    art: { ...T.mecha, shape: "octagon", finish: "steel" },
  },
  {
    slug: "neon-pilot",
    name: "Neon Pilot",
    kind: "watch",
    theme: "mecha",
    badges: ["soldOut"],
    price: 139,
    stock: 0,
    tagline: { es: "Despegue a medianoche", en: "Midnight launch" },
    description: {
      es: "Un HUD de piloto en verde y magenta sobre negro profundo. Agotado: apúntate para la próxima tanda.",
      en: "A pilot's HUD in green and magenta on deep black. Sold out: sign up for the next batch.",
    },
    art: { pattern: "mecha", colors: ["#7cff6b", "#e040fb", "#07070f"], shape: "octagon", finish: "black" },
  },
  {
    slug: "titan-09",
    name: "Titán 09",
    kind: "watch",
    theme: "mecha",
    tag: "unique",
    price: 189,
    stock: 1,
    tagline: { es: "El último en pie", en: "The last one standing" },
    description: {
      es: "Un mecha en reposo, visto desde abajo, con el sol saliendo detrás. Pieza única firmada en la trasera.",
      en: "A mecha at rest, seen from below, with the sun rising behind it. A one-of-one piece, signed on the caseback.",
    },
    art: { pattern: "mecha", colors: ["#ffb347", "#c2423a", "#1a1f2b"], finish: "black" },
  },
  {
    slug: "mochi",
    name: "Mochi",
    kind: "watch",
    theme: "kawaii",
    forHer: true,
    badges: ["new"],
    price: 99,
    tagline: { es: "Blandito, dulce y puntual", en: "Soft, sweet and on time" },
    description: {
      es: "Pequeños mochis sonrientes flotando entre estrellas pastel. Esfera blanca con correa de caucho rosa.",
      en: "Little smiling mochis floating between pastel stars. White dial with a pink rubber strap.",
    },
    art: { ...T.kawaii, finish: "white" },
  },
  {
    slug: "neko-cafe",
    name: "Neko Café",
    kind: "watch",
    theme: "kawaii",
    compareAt: 129,
    price: 109,
    tagline: { es: "Un café con gatos, a todas horas", en: "A cat café, at any hour" },
    description: {
      es: "Gatitos durmiendo sobre tazas de café en tonos crema y caramelo.",
      en: "Kittens napping on coffee cups in cream and caramel tones.",
    },
    art: { pattern: "kawaii", colors: ["#fff0d9", "#d9a066", "#f6d6c2"], finish: "gold" },
  },
  {
    slug: "kumo",
    name: "Kumo",
    kind: "watch",
    theme: "kawaii",
    compareAt: 119,
    price: 99,
    tagline: { es: "Nubes con cara de buen día", en: "Clouds having a good day" },
    description: {
      es: "Nubes sonrientes sobre un cielo celeste. El reloj más alegre de la colección.",
      en: "Smiling clouds over a sky-blue background. The happiest watch in the collection.",
    },
    art: { pattern: "kawaii", colors: ["#ffffff", "#9fd8f0", "#cfeefa"], finish: "steel" },
  },
  {
    slug: "enso",
    name: "Ensō",
    kind: "watch",
    theme: "minimal",
    price: 119,
    tagline: { es: "Un círculo, un solo trazo", en: "One circle, one stroke" },
    description: {
      es: "El círculo zen pintado de un solo trazo con tinta negra sobre una esfera hueso. Menos es todo.",
      en: "The zen circle painted in a single stroke of black ink on a bone dial. Less is everything.",
    },
    art: { ...T.minimal, finish: "steel" },
  },
  {
    slug: "shiro",
    name: "Shiro",
    kind: "watch",
    theme: "minimal",
    forHer: true,
    price: 109,
    tagline: { es: "Blanco sobre blanco", en: "White on white" },
    description: {
      es: "Una rama de bambú en relieve blanco sobre blanco. Solo se ve cuando le da la luz.",
      en: "A bamboo branch in white-on-white relief. You only see it when the light hits it.",
    },
    art: { pattern: "enso", colors: ["#d8d2c4", "#ffffff", "#f7f5f0"], finish: "white" },
  },
  {
    slug: "kuro",
    name: "Kuro",
    kind: "watch",
    theme: "minimal",
    compareAt: 129,
    price: 109,
    tagline: { es: "Negro absoluto", en: "Absolute black" },
    description: {
      es: "Un ensō dorado sobre negro mate. Elegante de día, discreto de noche.",
      en: "A gold ensō on matte black. Elegant by day, discreet by night.",
    },
    art: { pattern: "enso", colors: ["#d4af37", "#5a5a5a", "#0d0d0d"], finish: "black" },
  },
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
];

const isWatch = (p: Product) => p.kind === "watch";

export const THEMES = ["shonen", "shojo", "mecha", "kawaii", "minimal", "anime", "nature"] as const;

export const COLLECTIONS: Collection[] = [
  {
    slug: "all",
    title: { es: "Todos los relojes", en: "All Watches" },
    description: {
      es: "Cada esfera es una obra pintada a mano: anime, color y horas de trabajo en tu muñeca.",
      en: "Every dial is a hand-painted artwork: anime, color and hours of work on your wrist.",
    },
    filter: isWatch,
    art: T.shonen,
  },
  {
    slug: "shonen",
    title: { es: "Shōnen", en: "Shōnen" },
    description: { es: "Acción, rivales y poder sin límites.", en: "Action, rivals and limitless power." },
    filter: (p) => p.theme === "shonen",
    art: T.shonen,
  },
  {
    slug: "shojo",
    title: { es: "Shōjo", en: "Shōjo" },
    description: { es: "Flores, estrellas y corazones valientes.", en: "Flowers, stars and brave hearts." },
    filter: (p) => p.theme === "shojo",
    art: T.shojo,
  },
  {
    slug: "mecha",
    title: { es: "Mecha", en: "Mecha" },
    description: { es: "Robots gigantes y cabinas de neón.", en: "Giant robots and neon cockpits." },
    filter: (p) => p.theme === "mecha",
    art: T.mecha,
  },
  {
    slug: "kawaii",
    title: { es: "Kawaii", en: "Kawaii" },
    description: { es: "Lo más adorable, en tu muñeca.", en: "The cutest things, on your wrist." },
    filter: (p) => p.theme === "kawaii",
    art: T.kawaii,
  },
  {
    slug: "minimal",
    title: { es: "Minimal", en: "Minimal" },
    description: { es: "Un solo trazo. Nada más.", en: "One stroke. Nothing more." },
    filter: (p) => p.theme === "minimal",
    art: T.minimal,
  },
  {
    slug: "anime",
    title: { es: "Anime", en: "Anime" },
    description: { es: "Héroes, rivales y aventuras en la esfera.", en: "Heroes, rivals and adventures on the dial." },
    filter: (p) => p.theme === "anime",
    art: T.anime,
    banner: "/images/collections/anime.jpg",
  },
  {
    slug: "nature",
    title: { es: "Naturaleza", en: "Nature" },
    description: { es: "Bosques, flores, montañas y cielos.", en: "Forests, flowers, mountains and skies." },
    filter: (p) => p.theme === "nature",
    art: T.nature,
    banner: "/images/collections/nature-clouds.jpg",
  },
  {
    slug: "unique-pieces",
    title: { es: "Piezas únicas", en: "One-of-One Pieces" },
    description: {
      es: "Relojes que solo existen una vez. Cuando se venden, no se vuelven a pintar.",
      en: "Watches that exist only once. When they sell, they're never painted again.",
    },
    filter: (p) => p.tag === "unique",
    art: { pattern: "speedlines", colors: ["#fff1d6", "#e02b20", "#2a0a08"] },
  },
  {
    slug: "limited-edition",
    title: { es: "Edición limitada", en: "Limited Edition" },
    description: {
      es: "Series cortas y numeradas a mano. Coleccionables desde el primer día.",
      en: "Short runs, numbered by hand. Collectible from day one.",
    },
    filter: (p) => p.tag === "limited",
    art: T.mecha,
  },
  {
    slug: "for-her",
    title: { es: "Para ella", en: "For Her" },
    description: {
      es: "Esferas delicadas, cajas pequeñas y mucho color, elegidos para ella.",
      en: "Delicate dials, petite cases and plenty of color, chosen for her.",
    },
    filter: (p) => Boolean(p.forHer),
    art: T.shojo,
  },
  {
    slug: "gifts",
    title: { es: "Temporada de regalos", en: "Gift Season" },
    description: {
      es: "Los regalos que nadie más va a hacer, con descuento por tiempo limitado.",
      en: "The gifts nobody else will give, discounted for a limited time.",
    },
    filter: (p) => Boolean(p.compareAt),
    art: { pattern: "cosmos", colors: ["#ffd23f", "#40bec1", "#124370"] },
  },
  {
    slug: "accessories",
    title: { es: "Accesorios", en: "Accessories" },
    description: { es: "Correas y estuches para tus relojes Nanudi.", en: "Straps and cases for your Nanudi watches." },
    filter: (p) => p.kind !== "watch",
    art: T.mecha,
  },
  {
    slug: "straps",
    title: { es: "Correas", en: "Straps" },
    description: { es: "Cambia de estilo en diez segundos.", en: "Change your style in ten seconds." },
    filter: (p) => p.kind === "strap",
    art: T.shojo,
  },
  {
    slug: "storage",
    title: { es: "Estuches", en: "Watch Storage" },
    description: { es: "Guarda y luce tu colección.", en: "Keep and show off your collection." },
    filter: (p) => p.kind === "storage",
    art: T.mecha,
  },
];

export const findProduct = (slug: string) => PRODUCTS.find((p) => p.slug === slug);
export const findCollection = (slug: string) => COLLECTIONS.find((c) => c.slug === slug);
export const collectionProducts = (c: Collection) => PRODUCTS.filter(c.filter);
export const themeCollection = (p: Product) => (p.theme ? findCollection(p.theme) : undefined);
export const isSoldOut = (p: Product) => p.stock === 0;

/** Straps offered under "Complete your set" on a watch's page. */
export const addOnsFor = (p: Product) => (p.kind === "watch" ? PRODUCTS.filter((a) => a.kind === "strap") : []);

/** Watches that look like this one: same theme first, then everything else. */
export function relatedTo(p: Product, count = 8) {
  return PRODUCTS.filter((o) => o.slug !== p.slug && o.kind === p.kind)
    .sort((a, b) => Number(b.theme === p.theme) - Number(a.theme === p.theme))
    .slice(0, count);
}

/** Formats whole euros: "149,00 €" in Spanish, "€149.00" in English. */
export function money(amount: number, lang: Locale): string {
  return new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-IE", {
    style: "currency",
    currency: STORE.currency.toUpperCase(),
    minimumFractionDigits: 2,
  }).format(amount);
}
