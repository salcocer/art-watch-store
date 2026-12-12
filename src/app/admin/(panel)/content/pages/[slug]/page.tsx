import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminUsers, pages, pageVersions } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { dateTime } from "@/lib/admin/format";
import { savePage } from "../../actions";

export const metadata: Metadata = { title: "Página" };

export default async function PageEditor({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ version?: string }> }) {
  await requirePermission("content");
  const { slug } = await params;
  const { version } = await searchParams;
  const db = await getDb();
  const [page] = await db.select().from(pages).where(eq(pages.slug, slug));
  if (!page) notFound();
  const versions = await db.select({ v: pageVersions, who: adminUsers.name }).from(pageVersions).leftJoin(adminUsers, eq(adminUsers.id, pageVersions.authorId)).where(eq(pageVersions.pageSlug, slug)).orderBy(desc(pageVersions.createdAt));
  const shown = version ? versions.find((x) => String(x.v.id) === version)?.v : undefined;
  const pair = (name: string, value: { es: string; en: string } | undefined, area = false) => (
    <div className="a-form-row">
      {(["es", "en"] as const).map((l) => (
        <label key={l} className="a-field">
          <span>{l === "es" ? "Español" : "Inglés"}</span>
          {area ? <textarea name={`${name}_${l}`} rows={5} defaultValue={value?.[l]} /> : <input name={`${name}_${l}`} defaultValue={value?.[l]} />}
        </label>
      ))}
    </div>
  );
  return (
    <>
      <PageHead title={page.title.es} sub={<Link href={`/policies/${page.slug}`}>Ver en la web ↗</Link>} />
      <div className="a-grid a-grid-side">
        {shown ? (
          <Card title={`Versión del ${dateTime(shown.createdAt)} (solo lectura)`} action={<Link href={`/admin/content/pages/${slug}`}>Volver a la actual</Link>}>
            <h3>{shown.title.es}</h3>
            {shown.sections.map((s, i) => (
              <div key={i} style={{ marginTop: 10 }}>
                <strong>{s.h.es}</strong>
                <p style={{ whiteSpace: "pre-wrap" }}>{s.body.es}</p>
              </div>
            ))}
          </Card>
        ) : (
          <ActionForm action={savePage} submit="Guardar página">
            <input type="hidden" name="slug" value={page.slug} />
            <Card title="Título y subtítulo">
              <div className="a-form">
                {pair("title", page.title)}
                {pair("sub", page.sub)}
              </div>
            </Card>
            {page.sections.map((s, i) => (
              <Card key={i} title={`Sección ${i + 1}`}>
                <div className="a-form">
                  {pair(`s${i}_h`, s.h)}
                  {pair(`s${i}_body`, s.body, true)}
                  {s.table && <p className="a-small a-muted">Esta sección tiene una tabla, que se mantiene igual.</p>}
                  <label className="a-check a-small">
                    <input type="checkbox" name={`s${i}_delete`} /> Quitar esta sección
                  </label>
                </div>
              </Card>
            ))}
            <Card title="Añadir una sección">
              <div className="a-form">
                {pair("new_h", undefined)}
                {pair("new_body", undefined, true)}
              </div>
            </Card>
          </ActionForm>
        )}
        <Card title="Historial">
          {versions.length === 0 ? (
            <p className="a-muted">Sin versiones anteriores.</p>
          ) : (
            versions.map(({ v, who }) => (
              <p key={v.id} style={{ marginBottom: 6 }}>
                <Link href={`/admin/content/pages/${slug}?version=${v.id}`}>{dateTime(v.createdAt)}</Link> <span className="a-muted a-small">{who ?? ""}</span>
              </p>
            ))
          )}
          <p className="a-small a-muted" style={{ marginTop: 8 }}>
            Cada versión es el texto tal como estaba hasta esa fecha.
          </p>
        </Card>
      </div>
    </>
  );
}
