import type { Metadata } from "next";
import { PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { collections } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage() {
  await requirePermission("products");
  const db = await getDb();
  const cols = await db.select({ slug: collections.slug, title: collections.title, rule: collections.rule }).from(collections);
  const themes = cols.filter((c) => c.rule.type === "theme").map((c) => ({ slug: c.slug, title: c.title.es }));
  return (
    <>
      <PageHead title="Nuevo producto" sub="Se crea como borrador; después podrás añadir fotos y publicarlo." />
      <ProductForm themes={themes} />
    </>
  );
}
