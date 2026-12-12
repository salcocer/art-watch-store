import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { posts } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { savePost } from "../../actions";
import { CoverEditor } from "./cover";

export const metadata: Metadata = { title: "Entrada del blog" };

export default async function PostEditor({ params }: { params: Promise<{ slug: string }> }) {
  await requirePermission("content");
  const { slug } = await params;
  const db = await getDb();
  const [p] = slug === "new" ? [undefined] : await db.select().from(posts).where(eq(posts.slug, slug));
  if (slug !== "new" && !p) notFound();
  const pair = (name: string, label: string, value?: { es: string; en: string }, area = false, rows = 3) => (
    <div className="a-form-row">
      {(["es", "en"] as const).map((l) => (
        <label key={l} className="a-field">
          <span>
            {label} ({l === "es" ? "español" : "inglés"})
          </span>
          {area ? <textarea name={`${name}_${l}`} rows={rows} defaultValue={value?.[l]} /> : <input name={`${name}_${l}`} defaultValue={value?.[l]} />}
        </label>
      ))}
    </div>
  );
  return (
    <>
      <PageHead title={p ? p.title.es : "Nueva entrada"} sub={p && <Link href={`/blog/${p.slug}`}>Ver en la web ↗</Link>} />
      <div className="a-grid a-grid-side">
        <ActionForm action={savePost} submit="Guardar entrada">
          {p && <input type="hidden" name="id" value={p.id} />}
          <Card title="Texto">
            <div className="a-form">
              {pair("title", "Título", p?.title)}
              {pair("excerpt", "Resumen", p?.excerpt, true, 2)}
              {pair("body", "Texto", p?.body, true, 16)}
              <p className="a-small a-muted">Separa los párrafos con una línea en blanco. Una línea que empieza por «## » es un subtítulo.</p>
            </div>
          </Card>
          <Card title="Publicación">
            <div className="a-form">
              <div className="a-form-row">
                <label className="a-field">
                  <span>Dirección</span>
                  <input name="slug" defaultValue={p?.slug} required />
                </label>
                <label className="a-field">
                  <span>Fecha</span>
                  <input name="publishedAt" type="date" defaultValue={p?.publishedAt} />
                </label>
                <label className="a-field">
                  <span>Estado</span>
                  <select name="status" defaultValue={p?.status ?? "draft"}>
                    <option value="draft">Borrador</option>
                    <option value="published">Publicada</option>
                  </select>
                </label>
              </div>
              {pair("category", "Categoría", p?.category)}
              <div className="a-form-row">
                <label className="a-field">
                  <span>Autor</span>
                  <input name="author" defaultValue={p?.author ?? "Nanudi"} />
                </label>
                <label className="a-field">
                  <span>Etiquetas (separadas por comas)</span>
                  <input name="tags" defaultValue={p?.tags.join(", ")} />
                </label>
              </div>
            </div>
          </Card>
        </ActionForm>
        {p && (
          <Card title="Portada">
            <CoverEditor slug={p.slug} cover={p.cover} />
          </Card>
        )}
      </div>
    </>
  );
}
