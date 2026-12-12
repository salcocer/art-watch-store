"use server";

import { eq, inArray, sql } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { products, type ArtJson, type Photo, type Rights } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { can, requireAdmin, requirePermission } from "@/lib/admin/dal";
import { isOurUpload } from "@/lib/admin/storage";
import { CATALOG_TAG } from "@/lib/catalog-server";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const cents = (v: string) => (v === "" ? null : Math.round(Number(v.replace(",", ".")) * 100));
const int = (v: string) => (v === "" ? null : Math.round(Number(v)));

function refresh(slug?: string) {
  revalidateTag(CATALOG_TAG, { expire: 0 });
  revalidatePath("/admin/products");
  if (slug) revalidatePath(`/admin/products/${slug}`);
}

export async function saveProduct(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("products");
  const id = int(t(form, "id"));
  const slug = t(form, "slug").toLowerCase();
  const name = t(form, "name");
  const kind = t(form, "kind") as "watch" | "strap" | "storage";
  const price = cents(t(form, "price"));
  const compareAt = cents(t(form, "compareAt"));
  const stock = int(t(form, "stock"));
  const edition = int(t(form, "edition"));
  const tag = t(form, "tag") || null;

  if (!name) return { error: "El producto necesita un nombre." };
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return { error: "La dirección (slug) solo puede tener minúsculas, números y guiones." };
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
    updatedAt: new Date(),
  };

  const db = await getDb();
  const [clash] = await db.select({ id: products.id }).from(products).where(eq(products.slug, slug));
  if (clash && clash.id !== id) return { error: "Ya hay un producto con esa dirección." };

  if (id) {
    const [before] = await db.select().from(products).where(eq(products.id, id));
    if (!before) return { error: "Producto no encontrado." };
    await db.update(products).set(values).where(eq(products.id, id));
    if (before.priceCents !== price) await audit(admin.id, "product.price", { type: "product", id: slug }, { from: before.priceCents, to: price });
    await audit(admin.id, "product.update", { type: "product", id: slug });
    refresh(slug);
    if (before.slug !== slug) redirect(`/admin/products/${slug}`);
    return { ok: "Guardado. La tienda ya muestra los cambios." };
  }
  await db.insert(products).values(values);
  await audit(admin.id, "product.create", { type: "product", id: slug });
  refresh(slug);
  redirect(`/admin/products/${slug}?created=1`);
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
    .set({ photos: change([...p.photos]), updatedAt: new Date() })
    .where(eq(products.slug, slug));
  refresh(slug);
}

export async function addPhoto(form: FormData) {
  await photoAccess();
  const url = t(form, "url");
  if (!isOurUpload(url)) throw new Error("Unknown file");
  await withPhotos(t(form, "slug"), (photos) => [...photos, { url }]);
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
    else if (op === "alt") photos[i] = { ...photos[i]!, alt: { es: t(form, "alt_es"), en: t(form, "alt_en") || t(form, "alt_es") } };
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
  await db.insert(products).values({ ...rest, slug: copy, name: `${p.name} (copia)`, status: "draft", editionsSold: 0, photos: [] });
  await audit(admin.id, "product.create", { type: "product", id: copy }, { from: slug });
  refresh();
  redirect(`/admin/products/${copy}`);
}

/** Bulk price changes and sales on a selection of products. */
export async function bulkPrices(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("products");
  const slugs = form.getAll("slugs").map(String);
  const op = t(form, "op");
  const pct = Number(t(form, "percent").replace(",", "."));
  if (!slugs.length) return { error: "Elige al menos un producto." };
  const db = await getDb();
  if (op === "status") {
    const status = t(form, "status") as "draft" | "published" | "archived";
    if (!["draft", "published", "archived"].includes(status)) return { error: "Estado no válido." };
    await db.update(products).set({ status, updatedAt: new Date() }).where(inArray(products.slug, slugs));
    await audit(admin.id, "product.update", { type: "products", id: slugs.join(",") }, { status });
    refresh();
    return { ok: `${slugs.length} productos actualizados.` };
  }
  if (op === "endsale") {
    await db
      .update(products)
      .set({ priceCents: sql`coalesce(${products.compareAtCents}, ${products.priceCents})`, compareAtCents: null, updatedAt: new Date() })
      .where(inArray(products.slug, slugs));
    await audit(admin.id, "sale.apply", { type: "products", id: slugs.join(",") }, { op });
    refresh();
    return { ok: "Rebajas quitadas: vuelven a su precio normal." };
  }
  if (!(pct > 0 && pct < 90)) return { error: "Escribe un porcentaje entre 1 y 89." };
  if (op === "sale") {
    // Original price becomes the struck-through price; products already on sale keep theirs.
    await db
      .update(products)
      .set({
        compareAtCents: sql`coalesce(${products.compareAtCents}, ${products.priceCents})`,
        priceCents: sql`round(coalesce(${products.compareAtCents}, ${products.priceCents}) * ${(100 - pct) / 100} / 100.0) * 100`,
        updatedAt: new Date(),
      })
      .where(inArray(products.slug, slugs));
  } else if (op === "up" || op === "down") {
    const factor = op === "up" ? 1 + pct / 100 : 1 - pct / 100;
    await db
      .update(products)
      .set({ priceCents: sql`round(${products.priceCents} * ${factor} / 100.0) * 100`, updatedAt: new Date() })
      .where(inArray(products.slug, slugs));
  } else return { error: "Elige una acción." };
  await audit(admin.id, op === "sale" ? "sale.apply" : "product.price", { type: "products", id: slugs.join(",") }, { op, pct });
  refresh();
  return { ok: op === "sale" ? `Rebaja del ${pct} % aplicada (redondeada al euro).` : `Precios cambiados un ${pct} % (redondeados al euro).` };
}
