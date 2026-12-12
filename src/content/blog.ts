import type { Art, L } from "@/lib/catalog";

// The blog the database starts with (src/db/seed.ts); after that, edit posts in
// Admin → Contenido. Body paragraphs are separated by a blank line; a line starting
// with "## " is a heading. Cover photos go in /public/images/blog/, 1600×900.

export interface Post {
  slug: string;
  title: L;
  excerpt: L;
  category: L;
  date: string;
  minutes: number;
  author: string;
  tags: string[];
  body: L;
  cover?: string;
  art: Art;
}

export const POSTS: Post[] = [
  {
    slug: "care-hand-painted-watch",
    title: { es: "Cómo cuidar un reloj pintado a mano", en: "How to Care for a Hand-Painted Watch" },
    excerpt: {
      es: "Cinco hábitos sencillos para que los colores de tu Nanudi sigan como el primer día durante años.",
      en: "Five simple habits to keep your Nanudi's colors looking new for years.",
    },
    category: { es: "Guías", en: "Guides" },
    date: "2026-11-28",
    minutes: 4,
    author: "Nanudi",
    tags: ["Cuidado", "Taller"],
    art: { pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#5b2a4a"], finish: "gold" },
    body: {
      es: `Un reloj pintado a mano es una pequeña obra de arte que llevas puesta. La buena noticia es que cuidarlo es muy fácil.

## 1. Agua, la justa
Tu Nanudi aguanta salpicaduras y lluvia, pero no está pensado para nadar ni para la ducha. Quítatelo antes de meterte en el agua.

## 2. Perfume, lejos
Echa el perfume antes de ponerte el reloj y deja que se seque. Los productos químicos pueden apagar el brillo del cristal con el tiempo.

## 3. Un paño suave
Para limpiarlo, usa un paño de microfibra seco. Nada de alcohol ni limpiacristales.

## 4. Guárdalo con cariño
Cuando no lo lleves, guárdalo en su caja o en un estuche, lejos del sol directo.

## 5. Revisión cada dos años
Cambia la pila cuando se agote. La primera sustitución corre de nuestra cuenta.`,
      en: `A hand-painted watch is a small artwork you wear. The good news: looking after it is easy.

## 1. Water, in moderation
Your Nanudi handles splashes and rain, but it isn't made for swimming or showering. Take it off before you get in the water.

## 2. Keep perfume away
Spray perfume before putting your watch on and let it dry. Chemicals can dull the crystal over time.

## 3. A soft cloth
Clean it with a dry microfibre cloth. No alcohol, no glass cleaner.

## 4. Store it with care
When you're not wearing it, keep it in its box or a case, out of direct sunlight.

## 5. A check-up every two years
Replace the battery when it runs out. The first replacement is on us.`,
    },
  },
  {
    slug: "anime-watch-gift-ideas",
    title: { es: "Cinco ideas para regalar un reloj de anime", en: "Five Ideas for Gifting an Anime Watch" },
    excerpt: {
      es: "Del fan de los mecha a la amiga que lo ve todo en versión original: cómo acertar con un Nanudi.",
      en: "From the mecha fan to the friend who watches everything subbed: how to pick the right Nanudi.",
    },
    category: { es: "Regalos", en: "Gifts" },
    date: "2026-11-15",
    minutes: 5,
    author: "Nanudi",
    tags: ["Regalos", "Colecciones"],
    art: { pattern: "speedlines", colors: ["#ffd23f", "#f16235", "#1a0f0a"], shape: "octagon", finish: "black" },
    body: {
      es: `Regalar un reloj es regalar tiempo. Regalar un Nanudi es regalar una historia.

## Para quien vive en modo shōnen
Busca colores intensos y movimiento: Raijin o Hanabi son apuestas seguras.

## Para quien colecciona robots
La colección Mecha tiene paneles, remaches y neones. Kurogane es nuestra edición limitada más pedida.

## Para quien lo quiere todo bonito
Kawaii es la colección más alegre: Mochi, Kumo y Neko Café sacan una sonrisa a cualquiera.

## Para quien prefiere lo sencillo
Ensō, Shiro y Kuro dicen mucho con muy poco.

## Para quien lo tiene todo
Un diseño a medida: su mascota, su viaje favorito o su personaje, pintado solo para esa persona.`,
      en: `Giving a watch is giving time. Giving a Nanudi is giving a story.

## For the one who lives in shōnen mode
Go for bold color and movement: Raijin or Hanabi are safe bets.

## For the robot collector
The Mecha collection has armor panels, rivets and neon. Kurogane is our most requested limited edition.

## For the one who loves everything cute
Kawaii is our happiest collection: Mochi, Kumo and Neko Café make anyone smile.

## For the one who keeps it simple
Ensō, Shiro and Kuro say a lot with very little.

## For the one who has everything
A bespoke design: their pet, their favorite trip or their character, painted just for them.`,
    },
  },
  {
    slug: "from-sketch-to-dial",
    title: { es: "Del boceto a la esfera: así pintamos un Nanudi", en: "From Sketch to Dial: How We Paint a Nanudi" },
    excerpt: {
      es: "Lupa, pinceles de tres pelos y mucha paciencia. Te contamos qué pasa en el taller.",
      en: "A loupe, three-hair brushes and plenty of patience. Here's what happens in the studio.",
    },
    category: { es: "Taller", en: "Studio" },
    date: "2026-10-30",
    minutes: 6,
    author: "Nanudi",
    tags: ["Taller", "A medida"],
    art: { pattern: "mecha", colors: ["#40bec1", "#2b5d8a", "#0b1a2b"], shape: "octagon" },
    body: {
      es: `Cada reloj Nanudi pasa por las mismas cinco etapas, tanto si es una edición limitada como un encargo a medida.

## El boceto
Dibujamos la esfera en papel a tamaño real. Marcamos dónde caen las agujas para que nunca tapen lo importante.

## La preparación
Abrimos un reloj nuevo, sacamos la esfera y le damos una capa de imprimación para que la pintura agarre.

## La pintura
Pintamos de fondo a frente: primero el cielo y los fondos, después las sombras y, al final, las luces. Los detalles más finos se pintan con un solo pelo.

## El sellado
Una capa de barniz UV protege los colores del sol y del roce.

## La prueba
Montamos el reloj, lo cronometramos durante 24 horas y lo revisamos con lupa. Solo entonces va a su caja de regalo.`,
      en: `Every Nanudi watch goes through the same five stages, whether it's a limited edition or a bespoke commission.

## The sketch
We draw the dial on paper at full size, marking where the hands fall so they never hide what matters.

## The prep
We open a new watch, take out the dial and prime it so the paint grips.

## The painting
We paint from back to front: first the sky and backgrounds, then the shadows, and the highlights last. The finest details are painted with a single hair.

## The seal
A coat of UV varnish protects the colors from sunlight and wear.

## The test
We put the watch back together, time it for 24 hours and check it under a loupe. Only then does it go into its gift box.`,
    },
  },
];

export const findPost = (slug: string) => POSTS.find((p) => p.slug === slug);
