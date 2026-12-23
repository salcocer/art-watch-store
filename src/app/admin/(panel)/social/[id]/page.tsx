import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Preview } from "@/components/admin/social-content";
import { Badge, Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { products, socialAccounts, socialContent, socialPosts } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { networkLabel, POST_STATUS, spainTime } from "@/lib/social";
import { deletePost, updatePost } from "../actions";

export const metadata: Metadata = { title: "Publicación" };

export default async function PostPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("marketing");
  const db = await getDb();
  const [row] = await db
    .select({ post: socialPosts, content: socialContent, name: products.name, account: socialAccounts.name })
    .from(socialPosts)
    .innerJoin(socialContent, eq(socialContent.id, socialPosts.contentId))
    .leftJoin(products, eq(products.slug, socialContent.productSlug))
    .leftJoin(socialAccounts, eq(socialAccounts.id, socialPosts.accountId))
    .where(eq(socialPosts.id, Number((await params).id)));
  if (!row) notFound();
  const { post, content, name, account } = row;
  const when = spainTime(post.scheduledAt);
  const fixed = post.status === "published" || post.status === "sending" || post.status === "inbox";

  return (
    <>
      <PageHead title={`${name ?? (content.productSlug || "Tienda")} en ${networkLabel(post.network)}${account ? ` (${account})` : ""}`} sub={<Link href={`/admin/social?month=${when.day.slice(0, 7)}`}>← Calendario</Link>}>
        <Badge tone={POST_STATUS[post.status].tone}>{POST_STATUS[post.status].label}</Badge>
      </PageHead>
      <div className="a-stack">
        {post.status === "inbox" && (
          <Notice tone="info">Está en la app de TikTok de {account}: abre el aviso de la bandeja de entrada{content.kind === "reel" ? ", pega este texto" : ""} y pulsa «Publicar».</Notice>
        )}
        {post.error && <Notice tone="error">{post.error}</Notice>}
        <Card title={content.title} action={content.productSlug ? <Link href={`/admin/products/${content.productSlug}`}>Ver el producto</Link> : undefined}>
          <div className="a-grid a-grid-side">
            <div className="a-stack">
              {fixed ? (
                <>
                  <p>
                    {when.day.split("-").reverse().join("/")} a las {when.time}
                  </p>
                  <p style={{ whiteSpace: "pre-wrap" }}>{post.text}</p>
                </>
              ) : (
                <ActionForm action={updatePost} submit={post.status === "failed" ? "Guardar y reintentar" : "Guardar"}>
                  <input type="hidden" name="id" value={post.id} />
                  <div className="a-form-row">
                    <label className="a-field">
                      <span>Día</span>
                      <input type="date" name="day" defaultValue={when.day} required />
                    </label>
                    <label className="a-field">
                      <span>Hora (España)</span>
                      <input type="time" name="time" defaultValue={when.time} required />
                    </label>
                  </div>
                  <label className="a-field">
                    <span>Texto</span>
                    <textarea name="text" rows={8} defaultValue={post.text} />
                  </label>
                </ActionForm>
              )}
              <ActionForm action={deletePost} submit="Quitar del calendario" buttonClass="a-btn a-btn-danger">
                <input type="hidden" name="id" value={post.id} />
              </ActionForm>
            </div>
            <div>
              <Preview content={content} />
            </div>
          </div>
        </Card>
      </div>
    </>
  );
}
