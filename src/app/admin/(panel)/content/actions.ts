"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { pages, pageVersions, posts, translations, type PageSection } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { isOurUpload } from "@/lib/admin/storage";
import { CONTENT_TAG } from "@/lib/content-server";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const L = (f: FormData, k: string) => ({ es: t(f, `${k}_es`), en: t(f, `${k}_en`) || t(f, `${k}_es`) });

function refresh(path?: string) {
  revalidateTag(CONTENT_TAG, { expire: 0 });
  revalidatePath("/admin/content", "layout");
  if (path) revalidatePath(path);
}

export async function savePost(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("content");
  const id = Number(t(form, "id")) || null;
  const slug = t(form, "slug").toLowerCase();
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) return { error: "La dirección solo puede tener minúsculas, números y guiones." };
  if (!t(form, "title_es") || !t(form, "body_es")) return { error: "Escribe al menos el título y el texto en español." };
  const date = t(form, "publishedAt") || new Date().toISOString().slice(0, 10);
  const values = {
    slug,
    title: L(form, "title"),
    excerpt: L(form, "excerpt"),
    category: L(form, "category"),
    body: L(form, "body"),
    author: t(form, "author") || "Nanudi",
    tags: t(form, "tags")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean),
    minutes: Math.max(1, Math.round(t(form, "body_es").split(/\s+/).length / 200)),
    status: (t(form, "status") === "published" ? "published" : "draft") as "published" | "draft",
    publishedAt: date,
    updatedAt: new Date(),
  };
  const db = await getDb();
  const [clash] = await db.select({ id: posts.id }).from(posts).where(eq(posts.slug, slug));
  if (clash && clash.id !== id) return { error: "Ya hay una entrada con esa dirección." };
  if (id) await db.update(posts).set(values).where(eq(posts.id, id));
  else await db.insert(posts).values({ ...values, art: { pattern: "sakura", colors: ["#ffe3ec", "#f28bb0", "#5b2a4a"] } });
  await audit(admin.id, "content.post", { type: "post", id: slug });
  refresh(`/admin/content/posts/${slug}`);
  if (!id) redirect(`/admin/content/posts/${slug}`);
  return { ok: values.status === "published" ? "Guardado y publicado." : "Guardado como borrador." };
}

export async function setCover(form: FormData) {
  await requirePermission("content");
  const url = t(form, "url");
  if (url && !isOurUpload(url)) throw new Error("Unknown file");
  const db = await getDb();
  await db.update(posts).set({ cover: url || null, updatedAt: new Date() }).where(eq(posts.slug, t(form, "slug")));
  refresh(`/admin/content/posts/${t(form, "slug")}`);
}

export async function savePage(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("content");
  const slug = t(form, "slug");
  const db = await getDb();
  const [page] = await db.select().from(pages).where(eq(pages.slug, slug));
  if (!page) return { error: "Página no encontrada." };
  const sections: PageSection[] = [];
  for (let i = 0; form.has(`s${i}_h_es`); i++) {
    if (form.get(`s${i}_delete`) === "on") continue;
    const h = L(form, `s${i}_h`);
    const body = L(form, `s${i}_body`);
    if (!h.es && !body.es) continue;
    sections.push({ h, body, ...(page.sections[i]?.table ? { table: page.sections[i]!.table } : {}) });
  }
  if (t(form, "new_h_es") || t(form, "new_body_es")) sections.push({ h: L(form, "new_h"), body: L(form, "new_body") });
  // Keep the version being replaced, so you can see what the page said on any date.
  await db.insert(pageVersions).values({ pageSlug: slug, title: page.title, sub: page.sub, sections: page.sections, authorId: page.updatedBy });
  await db.update(pages).set({ title: L(form, "title"), sub: L(form, "sub"), sections, updatedAt: new Date(), updatedBy: admin.id }).where(eq(pages.slug, slug));
  await audit(admin.id, "content.page", { type: "page", id: slug });
  refresh(`/admin/content/pages/${slug}`);
  return { ok: "Página guardada. La versión anterior queda en el historial." };
}

export async function saveText(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("content");
  const key = t(form, "key");
  if (!/^[a-zA-Z0-9_.]+$/.test(key)) return { error: "Clave no válida." };
  const db = await getDb();
  for (const locale of ["es", "en"]) {
    const value = String(form.get(locale) ?? "");
    const original = String(form.get(`orig_${locale}`) ?? "");
    if (value === original || form.get("reset") === "1") {
      await db.delete(translations).where(and(eq(translations.key, key), eq(translations.locale, locale)));
    } else {
      await db
        .insert(translations)
        .values({ key, locale, value })
        .onConflictDoUpdate({ target: [translations.key, translations.locale], set: { value, updatedAt: new Date() } });
    }
  }
  await audit(admin.id, "content.translation", { type: "text", id: key });
  refresh();
  return { ok: form.get("reset") === "1" ? "Texto original restaurado." : "Texto guardado." };
}
