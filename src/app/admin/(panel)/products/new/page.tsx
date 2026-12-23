import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { collections } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { ProductForm } from "../product-form";
import { NewWatch } from "./new-watch";

export const metadata: Metadata = { title: "Nuevo producto" };

export default async function NewProductPage({ searchParams }: { searchParams: Promise<{ manual?: string }> }) {
  await requirePermission("products");
  const db = await getDb();
  const cols = await db.select({ slug: collections.slug, title: collections.title, rule: collections.rule }).from(collections);
  const themes = cols.filter((c) => c.rule.type === "theme").map((c) => ({ slug: c.slug, title: c.title.es }));
  const manual = Boolean((await searchParams).manual);
  return (
    <>
      <PageHead title={manual ? "Nuevo producto" : "Nuevo reloj"} sub={manual ? "Se crea como borrador; después podrás añadir fotos y publicarlo." : "Empieza por la imagen: las fotos y los textos salen solos."}>
        <Link className="a-btn" href={manual ? "/admin/products/new" : "/admin/products/new?manual=1"}>
          {manual ? "Crear un reloj desde una imagen" : "Rellenar a mano (correas, estuches…)"}
        </Link>
      </PageHead>
      {manual ? <ProductForm themes={themes} /> : <NewWatch themes={themes} />}
    </>
  );
}
