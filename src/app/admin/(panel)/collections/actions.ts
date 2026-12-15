"use server";

import { asc, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { collections, products, type CollectionRule } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { isOurUpload } from "@/lib/admin/storage";
import { CATALOG_TAG } from "@/lib/catalog-server";
import { LINKED_COLLECTIONS } from "@/lib/nav";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

function refresh(slug?: string) {
  revalidateTag(CATALOG_TAG, { expire: 0 });
  revalidatePath("/admin/collections");
  if (slug) revalidatePath(`/admin/collections/${slug}`);
}

export async function saveCollection(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("products");
  const id = Number(t(form, "id")) || null;
  const slug = t(form, "slug").toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return { error: "La dirección solo puede tener minúsculas, números y guiones." };
  if (!t(form, "title_es")) return { error: "Escribe el título en español." };
  const type = t(form, "rule_type");
  const value = t(form, "rule_value");
  let rule: CollectionRule;
  if (type === "manual") rule = { type, slugs: form.getAll("rule_slugs").map(String) };
  else if (type === "for-her" || type === "sale") rule = { type };
  else if (["kind", "not-kind", "theme", "tag"].includes(type) && value) rule = { type: type as "kind", value };
  else return { error: "Elige qué productos entran en la colección." };
  if (type === "theme" && value !== slug) return { error: "Una colección temática usa su propia dirección como tema." };
  const values = {
    slug,
    title: { es: t(form, "title_es"), en: t(form, "title_en") || t(form, "title_es") },
    description: { es: t(form, "description_es"), en: t(form, "description_en") || t(form, "description_es") },
    rule,
    art: { pattern: t(form, "art_pattern") || "speedlines", colors: [t(form, "art_c1"), t(form, "art_c2"), t(form, "art_c3")] as [string, string, string] },
    hidden: form.get("hidden") === "on",
    updatedAt: new Date(),
  };
  const db = await getDb();
  const [clash] = await db.select({ id: collections.id }).from(collections).where(eq(collections.slug, slug));
  if (clash && clash.id !== id) return { error: "Ya hay una colección con esa dirección." };
  const [before] = id ? await db.select().from(collections).where(eq(collections.id, id)) : [];
  if (before && before.slug !== slug && LINKED_COLLECTIONS[before.slug])
    return { error: `La dirección de esta colección no se puede cambiar: la web la enlaza desde ${LINKED_COLLECTIONS[before.slug]}.` };
  if (slug === "all" && values.hidden) return { error: "«Todos los relojes» no se puede ocultar: la web la enlaza desde muchos sitios." };
  if (id) {
    await db.update(collections).set(values).where(eq(collections.id, id));
    // A theme collection's products point to it by address: move them along.
    if (before && before.slug !== slug && before.rule.type === "theme")
      await db.update(products).set({ theme: slug, updatedAt: new Date() }).where(eq(products.theme, before.slug));
  } else {
    const last = await db.select({ sort: collections.sort }).from(collections).orderBy(asc(collections.sort));
    await db.insert(collections).values({ ...values, sort: (last.at(-1)?.sort ?? 0) + 1 });
  }
  await audit(admin.id, "collection.update", { type: "collection", id: slug });
  refresh(slug);
  // New, or its address changed: the editor's address changes with it.
  if (!id) redirect(`/admin/collections/${slug}`);
  if (before && before.slug !== slug) redirect(`/admin/collections/${slug}?saved=1`);
  return { ok: "Colección guardada." };
}

export async function setBanner(form: FormData) {
  await requirePermission("products");
  const url = t(form, "url");
  if (url && !isOurUpload(url)) throw new Error("Unknown file");
  const db = await getDb();
  await db.update(collections).set({ banner: url || null, updatedAt: new Date() }).where(eq(collections.slug, t(form, "slug")));
  refresh(t(form, "slug"));
}

export async function moveCollection(form: FormData) {
  await requirePermission("products");
  const db = await getDb();
  const list = await db.select().from(collections).orderBy(asc(collections.sort), asc(collections.id));
  const i = list.findIndex((c) => c.slug === t(form, "slug"));
  const j = t(form, "dir") === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j]!, list[i]!];
  for (const [n, c] of list.entries()) if (c.sort !== n) await db.update(collections).set({ sort: n }).where(eq(collections.id, c.id));
  refresh();
}

/** The eye button in the list: shown ↔ hidden. */
export async function toggleCollectionHidden(form: FormData) {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  if (slug === "all") return;
  const db = await getDb();
  const [c] = await db.select({ hidden: collections.hidden }).from(collections).where(eq(collections.slug, slug));
  if (!c) return;
  await db.update(collections).set({ hidden: !c.hidden, updatedAt: new Date() }).where(eq(collections.slug, slug));
  await audit(admin.id, "collection.update", { type: "collection", id: slug }, { hidden: !c.hidden });
  refresh(slug);
}

/** A hidden copy at the end of the list, to start a new collection from an existing one. */
export async function duplicateCollection(form: FormData) {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  const db = await getDb();
  const list = await db.select().from(collections).orderBy(asc(collections.sort));
  const c = list.find((x) => x.slug === slug);
  if (!c) throw new Error("Collection not found");
  let copy = `${slug}-copia`;
  for (let n = 2; list.some((x) => x.slug === copy); n++) copy = `${slug}-copia-${n}`;
  // A theme collection holds the products assigned to it; the copy starts as its own, empty theme.
  const rule: CollectionRule = c.rule.type === "theme" ? { type: "theme", value: copy } : c.rule;
  await db.insert(collections).values({
    slug: copy,
    title: { es: `${c.title.es} (copia)`, en: `${c.title.en} (copy)` },
    description: c.description,
    rule,
    art: c.art,
    banner: c.banner,
    hidden: true,
    sort: (list.at(-1)?.sort ?? 0) + 1,
  });
  await audit(admin.id, "collection.create", { type: "collection", id: copy }, { from: slug });
  refresh();
  redirect(`/admin/collections/${copy}`);
}

/** Deletes a collection. Products assigned to a theme collection stay in the shop, without a theme. */
export async function deleteCollection(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("products");
  const slug = t(form, "slug");
  if (LINKED_COLLECTIONS[slug]) return { error: `Esta colección no se puede eliminar: la web la enlaza desde ${LINKED_COLLECTIONS[slug]}. Puedes ocultarla.` };
  if (form.get("confirm") !== "on") return { error: "Marca la casilla para confirmar." };
  const db = await getDb();
  const [c] = await db.select().from(collections).where(eq(collections.slug, slug));
  if (!c) return { error: "La colección ya no existe." };
  let freed = 0;
  if (c.rule.type === "theme") {
    const assigned = await db.select({ id: products.id }).from(products).where(eq(products.theme, slug));
    freed = assigned.length;
    if (freed) await db.update(products).set({ theme: null, updatedAt: new Date() }).where(eq(products.theme, slug));
  }
  await db.delete(collections).where(eq(collections.id, c.id));
  await audit(admin.id, "collection.delete", { type: "collection", id: slug }, { title: c.title.es, products: freed });
  refresh();
  redirect("/admin/collections");
}
