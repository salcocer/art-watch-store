// Every image slot on the site, with the size to shoot or export it at.
// The shapes match the reference layout measured at 1920 px wide.
// README.md (Photo sizes) lists the same table for whoever takes the photos.

export const SLOTS = {
  hero: { w: 2560, h: 1440, note: "Home slideshow, full screen. Keep the subject in the middle and the bottom-left clear for text." },
  heroMobile: { w: 1080, h: 1920, note: "Optional phone crop of a hero slide." },
  tile: { w: 1000, h: 1000, note: "Collection carousel tile, square." },
  banner: { w: 2400, h: 900, note: "Full-width banner (For Her)." },
  card: { w: 1200, h: 1500, note: "Three feature cards, 4:5 portrait." },
  split: { w: 1600, h: 975, note: "Half-width image beside text." },
  featured: { w: 1600, h: 1350, note: "Featured product, right half." },
  mosaic: { w: 1600, h: 600, note: "Mosaic tile, cropped to fit 280 px rows." },
  collectionBanner: { w: 2400, h: 400, note: "Collection page header strip." },
  product: { w: 2000, h: 2000, note: "Product photo, square, on a light grey (#F9F9F9) or lifestyle background." },
  story: { w: 1600, h: 970, note: "Product story, beside text." },
  wide: { w: 2560, h: 1440, note: "Product story, full width, 16:9." },
  pageBanner: { w: 2400, h: 540, note: "About, Contact and FAQ page header." },
  portrait: { w: 1080, h: 1350, note: "Bespoke gallery and studio photo, 4:5." },
  reel: { w: 1080, h: 1920, note: "Bespoke hero video or photo, 9:16." },
  menu: { w: 800, h: 400, note: "Mega menu tile, 2:1." },
  menuGrid: { w: 640, h: 360, note: "Mega menu collection tile, 16:9." },
  blog: { w: 1600, h: 900, note: "Blog cover, 16:9." },
} as const;

export type Slot = keyof typeof SLOTS;
