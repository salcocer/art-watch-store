import { asc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { pages } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { dateTime } from "@/lib/admin/format";
import { ContentTabs } from "../tabs";

export const metadata: Metadata = { title: "Páginas legales" };

export default async function PagesList() {
  await requirePermission("content");
  const db = await getDb();
  const rows = await db.select().from(pages).orderBy(asc(pages.slug));
  return (
    <>
      <PageHead title="Contenido" sub="Envíos, devoluciones, privacidad y condiciones. Cada cambio guarda la versión anterior." />
      <ContentTabs current="pages" />
      <div className="a-table-wrap">
        <table className="a-table">
          <tbody>
            {rows.map((p) => (
              <tr key={p.slug}>
                <td>
                  <Link className="a-row-link" href={`/admin/content/pages/${p.slug}`}>
                    {p.title.es}
                  </Link>
                </td>
                <td className="a-muted">Cambiada {dateTime(p.updatedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
