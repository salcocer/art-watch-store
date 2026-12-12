"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { materials, productMaterials, products, stockMovements } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { CATALOG_TAG } from "@/lib/catalog-server";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export async function adjustStock(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("stock");
  const slug = t(form, "slug");
  const mode = t(form, "mode");
  const n = Math.round(Number(t(form, "amount")));
  const reason = t(form, "reason") as "manual" | "damaged" | "restock";
  if (!Number.isFinite(n)) return { error: "Escribe un número." };
  const db = await getDb();
  const [p] = await db.select().from(products).where(eq(products.slug, slug));
  if (!p) return { error: "Producto no encontrado." };
  if (mode === "made-to-order") {
    await db.update(products).set({ stock: null, updatedAt: new Date() }).where(eq(products.id, p.id));
  } else {
    const next = mode === "set" ? n : (p.stock ?? 0) + n;
    if (next < 0) return { error: "El stock no puede quedar en negativo." };
    await db.update(products).set({ stock: next, updatedAt: new Date() }).where(eq(products.id, p.id));
    const delta = next - (p.stock ?? 0);
    if (delta) await db.insert(stockMovements).values({ productSlug: slug, delta, reason: reason || "manual", actorId: admin.id, note: t(form, "note") || null });
  }
  await audit(admin.id, "stock.adjust", { type: "product", id: slug }, { mode, n });
  revalidateTag(CATALOG_TAG, { expire: 0 });
  revalidatePath("/admin/stock");
  return { ok: "Stock actualizado." };
}

export async function saveMaterial(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requirePermission("stock");
  const id = Number(t(form, "id")) || null;
  const name = t(form, "name");
  if (!name) return { error: "Escribe el nombre del material." };
  const values = { name, unit: t(form, "unit") || "ud.", stock: Math.round(Number(t(form, "stock")) || 0), lowThreshold: Math.round(Number(t(form, "low")) || 0) };
  const db = await getDb();
  if (id) await db.update(materials).set(values).where(eq(materials.id, id));
  else await db.insert(materials).values(values);
  revalidatePath("/admin/stock");
  return { ok: "Material guardado." };
}

export async function linkMaterial(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requirePermission("stock");
  const slug = t(form, "slug");
  const materialId = Number(t(form, "material"));
  const quantity = Math.round(Number(t(form, "quantity")) || 0);
  const db = await getDb();
  if (quantity <= 0) await db.delete(productMaterials).where(and(eq(productMaterials.productSlug, slug), eq(productMaterials.materialId, materialId)));
  else
    await db
      .insert(productMaterials)
      .values({ productSlug: slug, materialId, quantity })
      .onConflictDoUpdate({ target: [productMaterials.productSlug, productMaterials.materialId], set: { quantity } });
  revalidatePath("/admin/stock");
  return { ok: quantity <= 0 ? "Quitado." : "Guardado: se descontará al vender." };
}

export async function linkMaterialToAll(_: ActionResult, form: FormData): Promise<ActionResult> {
  await requirePermission("stock");
  const materialId = Number(t(form, "material"));
  const base = t(form, "base");
  const db = await getDb();
  const rows = await db.select({ slug: products.slug }).from(products).where(base === "*" ? eq(products.kind, "watch") : eq(products.baseModel, base));
  for (const r of rows)
    await db
      .insert(productMaterials)
      .values({ productSlug: r.slug, materialId, quantity: 1 })
      .onConflictDoUpdate({ target: [productMaterials.productSlug, productMaterials.materialId], set: { quantity: 1 } });
  revalidatePath("/admin/stock");
  return { ok: `Vinculado a ${rows.length} productos.` };
}

