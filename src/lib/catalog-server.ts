import "server-only";
import { asc, eq } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { getDb } from "@/db";
import { collections, products, settings } from "@/db/schema";
import { catalogFrom, type Art, type Badge, type CatalogData, type Product } from "./catalog";
import { HOMEPAGE, STORE, type HomepageSettings, type StoreSettings } from "./store";
import { defaultHomeSections, mergeHomeSections, type HomeSections, type SectionKey } from "./home-sections";
import type { Locale } from "@/i18n/config";
import { en } from "@/i18n/en";
import { es } from "@/i18n/es";
import { withOverrides } from "@/i18n/overrides";
import { getOverrides } from "./content-server";

export const HOME_SECTIONS_KEY = "home-sections";

// The published catalog and store settings, cached until the admin panel saves
// a change (which calls updateTag/revalidateTag with these tags).

// In development the cache is kept on disk across restarts, so data changed by a
// migration at startup could be hidden behind an old copy. A key per server start avoids that.
const DEV_RUN = process.env.NODE_ENV === "development" ? `-${Date.now()}` : "";

export const CATALOG_TAG = "catalog";
export const SETTINGS_TAG = "settings";

type Row = typeof products.$inferSelect;

export function toProduct(r: Row): Product {
  // Photo 1 ("Foto para el carrusel") is a wide banner for the home slideshow. Everywhere else
  // (cards, gallery, cart) uses the square photos, so it's kept apart when there are others.
  const hero = r.photos.find((p) => p.slot === "carousel");
  const square = hero && r.photos.length > 1 ? r.photos.filter((p) => p !== hero) : r.photos;
  return {
    slug: r.slug,
    name: r.name,
    kind: r.kind,
    theme: r.theme ?? undefined,
    tag: r.tag ?? undefined,
    badges: r.badges as Badge[],
    forHer: r.forHer,
    price: r.priceCents / 100,
    compareAt: r.compareAtCents != null ? r.compareAtCents / 100 : undefined,
    stock: r.stock ?? undefined,
    edition: r.edition ?? undefined,
    tagline: r.tagline,
    description: r.description,
    photos: square.map((p) => p.url),
    photoAlts: square.map((p) => p.alt),
    heroPhoto: hero?.url,
    art: r.art as Art,
    baseModel: r.baseModel ?? undefined,
    personalised: r.personalised,
    homeCarousel: r.homeCarousel,
    homeCarouselPos: r.homeCarouselPos ?? undefined,
    homeCarouselAt: r.homeCarouselAt?.getTime(),
  };
}

const loadCatalog = unstable_cache(
  async (): Promise<CatalogData> => {
    const db = await getDb();
    const [rows, cols] = await Promise.all([
      db.select().from(products).where(eq(products.status, "published")).orderBy(asc(products.sort), asc(products.id)),
      db.select().from(collections).where(eq(collections.hidden, false)).orderBy(asc(collections.sort), asc(collections.id)),
    ]);
    return {
      products: rows.map(toProduct),
      collections: cols.map((c) => ({
        slug: c.slug,
        title: c.title,
        description: c.description,
        rule: c.rule,
        art: c.art as Art,
        banner: c.banner ?? undefined,
      })),
    };
  },
  ["catalog-v3" + DEV_RUN],
  { tags: [CATALOG_TAG] },
);

/** The published catalog with lookups (find, collection, productsIn...). */
export async function getCatalog() {
  return catalogFrom(await loadCatalog());
}

export async function getCatalogData() {
  return loadCatalog();
}

const loadSettings = unstable_cache(
  async (): Promise<StoreSettings> => {
    const db = await getDb();
    const [row] = await db.select().from(settings).where(eq(settings.key, "store"));
    return { ...STORE, ...((row?.value as Partial<StoreSettings>) ?? {}) };
  },
  ["settings-store-v1" + DEV_RUN],
  { tags: [SETTINGS_TAG] },
);

/** Store details from Settings, falling back to the defaults in src/lib/store.ts. */
export async function getStoreSettings() {
  return loadSettings();
}

const loadHomepage = unstable_cache(
  async (): Promise<HomepageSettings> => {
    const db = await getDb();
    const [row] = await db.select().from(settings).where(eq(settings.key, "homepage"));
    return { ...HOMEPAGE, ...((row?.value as Partial<HomepageSettings>) ?? {}) };
  },
  ["settings-homepage-v4" + DEV_RUN],
  { tags: [SETTINGS_TAG] },
);

/** Hero slides, featured product and favorites, from Marketing → Homepage. */
export async function getHomepage() {
  return loadHomepage();
}

const loadSavedSections = unstable_cache(
  async (): Promise<Partial<Record<SectionKey, unknown>>> => {
    const db = await getDb();
    const [row] = await db.select().from(settings).where(eq(settings.key, HOME_SECTIONS_KEY));
    return (row?.value as Partial<Record<SectionKey, unknown>>) ?? {};
  },
  ["settings-home-sections-v1" + DEV_RUN],
  { tags: [SETTINGS_TAG] },
);

/** The sections someone saved in Marketing → Portada, as stored. */
export async function getSavedHomeSections() {
  return loadSavedSections();
}

/** A language's text with the edits from Contenido → Textos. */
async function editedDictFor(lang: Locale) {
  return withOverrides(lang === "es" ? es : en, await getOverrides(lang));
}

/** Each home page section: visible or not, its texts, links and photos. */
export async function getHomeSections(): Promise<HomeSections> {
  const [es, en, saved] = await Promise.all([editedDictFor("es"), editedDictFor("en"), loadSavedSections()]);
  return mergeHomeSections(defaultHomeSections(es, en), saved);
}
