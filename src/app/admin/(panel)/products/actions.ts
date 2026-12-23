"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { chunk, runBatch } from "@/db/batch";
import { orderItems, productMaterials, products, socialContent, stockMovements, stockReservations, type ArtJson, type Photo, type Rights } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { can, requireAdmin, requirePermission } from "@/lib/admin/dal";
import { deleteUnsoldProduct } from "@/lib/admin/delete-product";
import { removeProductSocial } from "@/lib/admin/social";
import { connectedBuffer, deleteUploads } from "@/lib/admin/social-server";
import { isOurUpload } from "@/lib/admin/storage";
import { isPhotoSlot, PHOTO_SLOTS, sortPhotos } from "@/lib/photo-slots";
import { CATALOG_TAG } from "@/lib/catalog-server";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const cents = (v: string) => (v === "" ? null : Math.round(Number(v.replace(",", ".")) * 100));
const int = (v: string) => (v === "" ? null : Math.round(Number(v)));
/** "Neon Pilot Ñ" → "neon-pilot-n": lowercase, no accents, words joined by hyphens. */
const slugify = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

function refresh(slug?: string) {
  revalidateTag(CATALOG_TAG, { expire: 0 });
  revalidatePath("/admin/products");
  if (slug) revalidatePath(`/admin/products/${slug}`);
}

export async function saveProduct(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("products");
  const id = int(t(form, "id"));
  const name = t(form, "name");
  let slug = slugify(name);
  const kind = t(form, "kind") as "watch" | "strap" | "storage";
  const price = cents(t(form, "price"));
  const compareAt = cents(t(form, "compareAt"));
  const stock = int(t(form, "stock"));
  const edition = int(t(form, "edition"));
  const tag = t(form, "tag") || null;

  if (!name) return { error: "El producto necesita un nombre." };
  if (!slug) return { error: "El nombre necesita al menos una letra o un número." };
  if (!["watch", "strap", "storage"].includes(kind)) return { error: "Tipo no válido." };
  if (price == null || !(price > 0)) return { error: "Escribe un precio mayor que 0." };
  if (compareAt != null && compareAt <= price) return { error: "El precio tachado tiene que ser mayor que el precio." };
  if (stock != null && !(stock >= 0)) return { error: "El stock no puede ser negativo. Déjalo vacío si se hace por encargo." };
  if (edition != null && !(edition > 0)) return { error: "La tirada tiene que ser mayor que 0." };
  if (tag && !["unique", "limited"].includes(tag)) return { error: "Etiqueta no válida." };
  if (!t(form, "tagline_es") || !t(form, "description_es")) return { error: "Escribe al menos el lema y la descripción en español." };

  const rights: Rights = { source: (t(form, "rights_source") || "unknown") as Rights["source"], note: t(form, "rights_note") || undefined };
  const art: ArtJson = {
    pattern: t(form, "art_pattern") || "speedlines",
    colors: [t(form, "art_c1") || "#ffd23f", t(form, "art_c2") || "#f16235", t(form, "art_c3") || "#1a0f0a"],
    shape: t(form, "art_shape") || undefined,
    finish: t(form, "art_finish") || undefined,
  };
  const values = {
    slug,
    name,
    kind,
    theme: t(form, "theme") || null,
    tag: tag as "unique" | "limited" | null,
    badges: form.getAll("badges").map(String),
    forHer: form.get("forHer") === "on",
    priceCents: price,
    compareAtCents: compareAt,
    stock,
    edition,
    tagline: { es: t(form, "tagline_es"), en: t(form, "tagline_en") || t(form, "tagline_es") },
    description: { es: t(form, "description_es"), en: t(form, "description_en") || t(form, "description_es") },
    art,
    baseModel: t(form, "baseModel") || null,
    taxCode: t(form, "taxCode") || null,
    personalised: form.get("personalised") === "on",
    rights,
    status: (t(form, "status") || "draft") as "draft" | "published" | "archived",
    sort: int(t(form, "sort")) ?? 0,
    homeCarousel: form.get("homeCarousel") === "on",
    homeCarouselPos: int(t(form, "homeCarouselPos")),
    homeCarouselAt: null as Date | null,
    updatedAt: new Date(),
  };

  const db = await getDb();
  // The address is the name in lowercase; if another product has it, add -2, -3...
  const base = slug;
  for (let n = 2; ; n++) {
    const [clash] = await db.select({ id: products.id }).from(products).where(eq(products.slug, slug));
    if (!clash || clash.id === id) break;
    slug = `${base}-${n}`;
  }
  values.slug = slug;

  if (id) {
    const [before] = await db.select().from(products).where(eq(products.id, id));
    if (!before) return { error: "Producto no encontrado." };
    // Keeps when it was first picked, so "most recently picked" doesn't change on every save.
    values.homeCarouselAt = values.homeCarousel ? (before.homeCarousel ? before.homeCarouselAt : new Date()) : null;
    await db.update(products).set(values).where(eq(products.id, id));
    if (before.slug !== slug) {
      // Renamed: move its stock history, reservations, materials and past order lines to the new address.
      await db.update(stockMovements).set({ productSlug: slug }).where(eq(stockMovements.productSlug, before.slug));
      await db.update(stockReservations).set({ productSlug: slug }).where(eq(stockReservations.productSlug, before.slug));
      await db.update(productMaterials).set({ productSlug: slug }).where(eq(productMaterials.productSlug, before.slug));
      await db.update(orderItems).set({ productSlug: slug }).where(eq(orderItems.productSlug, before.slug));
      await db.update(socialContent).set({ productSlug: slug }).where(eq(socialContent.productSlug, before.slug));
    }
    if (before.priceCents !== price) await audit(admin.id, "product.price", { type: "product", id: slug }, { from: before.priceCents, to: price });
    await audit(admin.id, "product.update", { type: "product", id: slug });
    refresh(slug);
    if (before.slug !== slug) redirect(`/admin/products/${slug}`);
    return { ok: "Guardado. La tienda ya muestra los cambios." };
  }
  values.homeCarouselAt = values.homeCarousel ? new Date() : null;
  await db.insert(products).values(values);
  await audit(admin.id, "product.create", { type: "product", id: slug });
  refresh(slug);
  redirect(`/admin/products/${slug}?created=1`);
}

/** «Nuevo reloj» from a picture: a draft with its five photos already in place. */
export async function createWatch(form: FormData): Promise<{ slug: string } | { error: string }> {
  const admin = await requirePermission("products");
  const name = t(form, "name");
  const base = slugify(name);
  const price = cents(t(form, "price"));
  const material = t(form, "baseModel");
  if (!base) return { error: "El nombre necesita al menos una letra o un número." };
  if (price == null || !(price > 0)) return { error: "Escribe un precio mayor que 0." };
  if (!t(form, "tagline_es") || !t(form, "description_es")) return { error: "Escribe al menos el lema y la descripción en español." };
  if (material !== "leather" && material !== "steel") return { error: "Elige cuero o acero." };
  const photos = photoSet(form);
  if (photos.length !== PHOTO_SLOTS.length) return { error: "Faltan fotos. Vuelve a pulsar «Crear reloj»." };

  const db = await getDb();
  let slug = base;
  for (let n = 2; (await db.select({ id: products.id }).from(products).where(eq(products.slug, slug))).length; n++) slug = `${base}-${n}`;
  const colors = t(form, "art").split(",").filter((c) => /^#[0-9a-f]{6}$/.test(c));
  await db.insert(products).values({
    slug,
    name,
    kind: "watch",
    theme: t(form, "theme") || null,
    priceCents: price,
    tagline: { es: t(form, "tagline_es"), en: t(form, "tagline_en") || t(form, "tagline_es") },
    description: { es: t(form, "description_es"), en: t(form, "description_en") || t(form, "description_es") },
    photos,
    art: { pattern: "speedlines", colors: colors.length === 3 ? (colors as [string, string, string]) : ["#ffd23f", "#f16235", "#1a0f0a"], finish: "steel" },
    baseModel: material,
    rights: { source: (t(form, "rights_source") || "unknown") as Rights["source"] },
    status: "draft",
  });
  await audit(admin.id, "product.create", { type: "product", id: slug });
  refresh(slug);
  return { slug };
}

/** The five generated photos sent with a form, in slot order. */
function photoSet(form: FormData): Photo[] {
  return PHOTO_SLOTS.flatMap(({ key }) => {
    const url = t(form, `photo_${key}`);
    return url && isOurUpload(url) ? [{ url, slot: key }] : [];
  });
}

export async function savePhotoSet(form: FormData) {
  await photoAccess();
  const set = photoSet(form);
  if (set.length !== PHOTO_SLOTS.length) throw new Error("Faltan fotos.");
  // The five standard photos are replaced together; any other photos stay.
  await withPhotos(t(form, "slug"), (photos) => [...photos.filter((p) => !p.slot), ...set]);
  const material = t(form, "baseModel");
  if (material === "leather" || material === "steel") {
    const db = await getDb();
    await db.update(products).set({ baseModel: material }).where(eq(products.slug, t(form, "slug")));
    refresh(t(form, "slug"));
  }
}

export async function publishProduct(form: FormData) {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  const db = await getDb();
  await db.update(products).set({ status: "published", updatedAt: new Date() }).where(eq(products.slug, slug));
  await audit(admin.id, "product.update", { type: "product", id: slug }, { status: "published" });
  refresh(slug);
}

async function photoAccess() {
  const admin = await requireAdmin();
  if (!can(admin.role, "products") && !can(admin.role, "products.photos")) throw new Error("Not allowed");
  return admin;
}

async function withPhotos(slug: string, change: (photos: Photo[]) => Photo[]) {
  const db = await getDb();
  const [p] = await db.select({ photos: products.photos }).from(products).where(eq(products.slug, slug));
  if (!p) throw new Error("Product not found");
  await db
    .update(products)
    .set({ photos: sortPhotos(change([...p.photos])), updatedAt: new Date() })
    .where(eq(products.slug, slug));
  refresh(slug);
}

export async function addPhoto(form: FormData) {
  await photoAccess();
  const url = t(form, "url");
  if (!isOurUpload(url)) throw new Error("Unknown file");
  const slot = t(form, "slot");
  // A standard photo replaces whatever was in that slot; anything else is added at the end.
  if (isPhotoSlot(slot)) await withPhotos(t(form, "slug"), (photos) => [...photos.filter((p) => p.slot !== slot), { url, slot }]);
  else await withPhotos(t(form, "slug"), (photos) => [...photos, { url }]);
}

export async function photoOp(form: FormData) {
  await photoAccess();
  const i = Number(form.get("index"));
  const op = t(form, "op");
  await withPhotos(t(form, "slug"), (photos) => {
    if (!photos[i]) return photos;
    if (op === "remove") photos.splice(i, 1);
    else if (op === "first") photos.unshift(...photos.splice(i, 1));
    else if (op === "left" && i > 0) [photos[i - 1], photos[i]] = [photos[i]!, photos[i - 1]!];
    else if (op === "right" && i < photos.length - 1) [photos[i + 1], photos[i]] = [photos[i]!, photos[i + 1]!];
    else if (op === "slot") {
      // Moves an existing photo into a standard slot; the photo that was there becomes an extra.
      const slot = t(form, "slot");
      if (!isPhotoSlot(slot)) return photos;
      for (const p of photos) if (p.slot === slot) delete p.slot;
      photos[i] = { ...photos[i]!, slot };
    } else if (op === "unslot") {
      const { slot: _s, ...rest } = photos[i]!;
      void _s;
      photos[i] = rest;
    } else if (op === "alt") photos[i] = { ...photos[i]!, alt: { es: t(form, "alt_es"), en: t(form, "alt_en") || t(form, "alt_es") } };
    return photos;
  });
}

export async function duplicateProduct(form: FormData) {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  const db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.slug, slug));
  if (!p) throw new Error("Product not found");
  let copy = `${slug}-copia`;
  for (let n = 2; (await db.select({ id: products.id }).from(products).where(eq(products.slug, copy))).length; n++) copy = `${slug}-copia-${n}`;
  const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = p;
  void _id;
  void _c;
  void _u;
  await db.insert(products).values({ ...rest, slug: copy, name: `${p.name} (copia)`, status: "draft", editionsSold: 0, photos: [], homeCarousel: false, homeCarouselAt: null });
  await audit(admin.id, "product.create", { type: "product", id: copy }, { from: slug });
  refresh();
  redirect(`/admin/products/${copy}`);
}

/** Deletes a product that never had an order (the rest can only be archived). */
export async function deleteProduct(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  if (form.get("confirm") !== "on") return { error: "Marca la casilla para confirmar." };
  const db = await getDb();
  const result = await deleteUnsoldProduct(db, slug);
  if (!result.ok) {
    if (result.reason === "missing") return { error: "El producto ya no existe." };
    if (result.reason === "ordered") return { error: "Este producto tiene pedidos y no se puede eliminar. Puedes archivarlo." };
    return { error: "Alguien lo está pagando ahora mismo. Vuelve a intentarlo dentro de una hora." };
  }
  await deleteUploads(await removeProductSocial(db, slug, await connectedBuffer(db).catch(() => null)));
  await audit(admin.id, "product.delete", { type: "product", id: slug }, { name: result.name });
  refresh();
  redirect("/admin/products");
}

/** The eye button in the product list: published ↔ draft. Archived products are left alone. */
export async function toggleProductStatus(form: FormData) {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  const db = await getDb();
  const [p] = await db.select({ status: products.status }).from(products).where(eq(products.slug, slug));
  if (!p || p.status === "archived") return;
  const status = p.status === "published" ? "draft" : "published";
  await db.update(products).set({ status, updatedAt: new Date() }).where(eq(products.slug, slug));
  await audit(admin.id, "product.update", { type: "product", id: slug }, { status });
  refresh(slug);
}

/** The star button in the product list: in or out of the home page carousel. */
export async function toggleHomeCarousel(form: FormData) {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  const db = await getDb();
  const [p] = await db.select({ on: products.homeCarousel }).from(products).where(eq(products.slug, slug));
  if (!p) return;
  const on = !p.on;
  await db.update(products).set({ homeCarousel: on, homeCarouselAt: on ? new Date() : null, updatedAt: new Date() }).where(eq(products.slug, slug));
  await audit(admin.id, "product.update", { type: "product", id: slug }, { homeCarousel: on });
  refresh(slug);
}

/** Bulk price changes and sales on a selection of products. */
export async function bulkPrices(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("products");
  const slugs = form.getAll("slugs").map(String);
  const op = t(form, "op");
  const pct = Number(t(form, "percent").replace(",", "."));
  if (!slugs.length) return { error: "Elige al menos un producto." };
  const db = await getDb();
  // In chunks: a long selection would pass D1's limit of 100 values per statement.
  const updateAll = (set: Partial<typeof products.$inferInsert> | Record<string, unknown>) =>
    runBatch(
      db,
      chunk(slugs).map((part) => db.update(products).set(set).where(inArray(products.slug, part))),
    );
  if (op === "status") {
    const status = t(form, "status") as "draft" | "published" | "archived";
    if (!["draft", "published", "archived"].includes(status)) return { error: "Estado no válido." };
    await updateAll({ status, updatedAt: new Date() });
    await audit(admin.id, "product.update", { type: "products", id: slugs.join(",") }, { status });
    refresh();
    return { ok: `${slugs.length} productos actualizados.` };
  }
  if (op === "endsale") {
    await updateAll({ priceCents: sql`coalesce(${products.compareAtCents}, ${products.priceCents})`, compareAtCents: null, updatedAt: new Date() });
    await audit(admin.id, "sale.apply", { type: "products", id: slugs.join(",") }, { op });
    refresh();
    return { ok: "Rebajas quitadas: vuelven a su precio normal." };
  }
  if (!(pct > 0 && pct < 90)) return { error: "Escribe un porcentaje entre 1 y 89." };
  if (op === "sale") {
    // Original price becomes the struck-through price; products already on sale keep theirs.
    await updateAll({
      compareAtCents: sql`coalesce(${products.compareAtCents}, ${products.priceCents})`,
      priceCents: sql`cast(round(coalesce(${products.compareAtCents}, ${products.priceCents}) * ${(100 - pct) / 100} / 100.0) * 100 as integer)`,
      updatedAt: new Date(),
    });
  } else if (op === "up" || op === "down") {
    const factor = op === "up" ? 1 + pct / 100 : 1 - pct / 100;
    await updateAll({ priceCents: sql`cast(round(${products.priceCents} * ${factor} / 100.0) * 100 as integer)`, updatedAt: new Date() });
  } else return { error: "Elige una acción." };
  await audit(admin.id, op === "sale" ? "sale.apply" : "product.price", { type: "products", id: slugs.join(",") }, { op, pct });
  refresh();
  return { ok: op === "sale" ? `Rebaja del ${pct} % aplicada (redondeada al euro).` : `Precios cambiados un ${pct} % (redondeados al euro).` };
}
