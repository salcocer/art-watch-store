import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Card, Empty, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { products, socialContent } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { connectedAccounts } from "@/lib/admin/direct";
import { bufferAccount } from "@/lib/admin/social";
import { spainTime } from "@/lib/social";
import { ScheduleForm } from "./form";

export const metadata: Metadata = { title: "Programar publicación" };

export default async function NewPostPage({ searchParams }: { searchParams: Promise<{ content?: string; product?: string; day?: string }> }) {
  await requirePermission("marketing");
  const q = await searchParams;
  const db = await getDb();
  const rows = await db
    .select({ content: socialContent, name: products.name })
    .from(socialContent)
    .leftJoin(products, eq(products.slug, socialContent.productSlug))
    .orderBy(desc(socialContent.createdAt), asc(socialContent.title));
  const options = rows.map(({ content: c, name }) => ({ id: c.id, product: name ?? (c.productSlug || "Tienda"), title: c.title, kind: c.kind, media: c.media, cover: c.cover, captions: c.captions }));
  const chosen =
    options.find((o) => o.id === Number(q.content)) ?? options[Math.max(0, rows.findIndex((r) => r.content.productSlug === q.product))];
  const [own, buffer] = await Promise.all([connectedAccounts(db), bufferAccount(db)]);
  const accounts = own.map((a) => ({ id: a.id, network: a.network, name: a.name, error: a.error }));
  const inBuffer = Object.fromEntries((buffer?.channels ?? []).map((c) => [c.service, c.name]));
  const next = new Date();
  next.setDate(next.getDate() + 1);
  const tomorrow = spainTime(next).day;

  return (
    <>
      <PageHead title="Programar publicación" sub={<Link href="/admin/social">← Calendario</Link>} />
      <Card>
        {chosen ? (
          <ScheduleForm options={options} chosen={chosen.id} accounts={accounts} inBuffer={inBuffer} day={/^\d{4}-\d{2}-\d{2}$/.test(q.day ?? "") ? q.day! : tomorrow} />
        ) : (
          <Empty>
            Todavía no hay contenido guardado. Entra en un reloj de <Link href="/admin/products">Productos</Link> y pulsa «Crear contenido para redes».
          </Empty>
        )}
      </Card>
    </>
  );
}
