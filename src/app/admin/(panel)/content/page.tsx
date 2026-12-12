import { desc } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { posts } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { day, fromNow } from "@/lib/admin/format";
import { ContentTabs } from "./tabs";

export const metadata: Metadata = { title: "Contenido" };

export default async function PostsPage() {
  await requirePermission("content");
  const db = await getDb();
  const rows = await db.select().from(posts).orderBy(desc(posts.publishedAt));
  const today = fromNow().toISOString().slice(0, 10);
  return (
    <>
      <PageHead title="Contenido" sub="Entradas del blog en español e inglés. Una fecha futura la publica ese día.">
        <Link className="a-btn a-btn-primary" href="/admin/content/posts/new">
          Nueva entrada
        </Link>
      </PageHead>
      <ContentTabs current="posts" />
      <div className="a-table-wrap">
        <table className="a-table">
          <tbody>
            {rows.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link className="a-row-link" href={`/admin/content/posts/${p.slug}`}>
                    {p.title.es}
                  </Link>
                  <div className="a-small a-muted">{p.title.en}</div>
                </td>
                <td>{p.category.es}</td>
                <td>{day(p.publishedAt)}</td>
                <td>{p.status === "draft" ? <Badge tone="amber">Borrador</Badge> : p.publishedAt > today ? <Badge tone="navy">Programada</Badge> : <Badge tone="green">Publicada</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
