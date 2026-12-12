"use server";

import { asc, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { collections, type CollectionRule } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { isOurUpload } from "@/lib/admin/storage";
import { CATALOG_TAG } from "@/lib/catalog-server";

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
  if (id) await db.update(collections).set(values).where(eq(collections.id, id));
  else {
    const last = await db.select({ sort: collections.sort }).from(collections).orderBy(asc(collections.sort));
    await db.insert(collections).values({ ...values, sort: (last.at(-1)?.sort ?? 0) + 1 });
  }
  await audit(admin.id, "collection.update", { type: "collection", id: slug });
  refresh(slug);
  if (!id) redirect(`/admin/collections/${slug}`);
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
