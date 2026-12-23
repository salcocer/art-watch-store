import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, Empty, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { requirePermission } from "@/lib/admin/dal";
import { connectedAccounts } from "@/lib/admin/direct";
import { bufferAccount, postsBetween } from "@/lib/admin/social";
import { NETWORKS, POST_STATUS, spainTime } from "@/lib/social";
import { markPublished, sync } from "./actions";

export const metadata: Metadata = { title: "Redes" };

const monthName = (month: string) => new Intl.DateTimeFormat("es-ES", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${month}-01T12:00:00Z`));
const dayName = (day: string) => new Intl.DateTimeFormat("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${day}T12:00:00Z`));
const addMonths = (month: string, n: number) => {
  const d = new Date(`${month}-01T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 7);
};

export default async function SocialPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  await requirePermission("marketing");
  const today = spainTime(new Date()).day;
  const { month: asked } = await searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked ?? "") ? asked! : today.slice(0, 7);
  const db = await getDb();
  // A day of slack on each side: the month is Spain's, the database's times are UTC.
  const from = new Date(Date.parse(`${month}-01T00:00:00Z`) - 86400000);
  const to = new Date(Date.parse(`${addMonths(month, 1)}-01T00:00:00Z`) + 86400000);
  const [rows, account, own] = await Promise.all([postsBetween(db, from, to), bufferAccount(db), connectedAccounts(db)]);
  const broken = own.filter((a) => a.error);
  const posts = rows.map((r) => ({ ...r, ...spainTime(r.post.scheduledAt) })).filter((r) => r.day.startsWith(month));

  const first = new Date(`${month}-01T12:00:00Z`);
  const blanks = (first.getUTCDay() + 6) % 7; // weeks start on Monday
  const length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const days = Array.from({ length }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
  const short = (n: string) => NETWORKS.find((x) => x.key === n)!.short;

  return (
    <>
      <PageHead title="Redes" sub="Lo que se publica en Instagram, TikTok y Facebook. Horas de España.">
        <Link className="a-btn" href="/admin/social/accounts">
          Cuentas
        </Link>
        <Link className="a-btn a-btn-primary" href="/admin/social/new">
          Programar
        </Link>
      </PageHead>
      <div className="a-stack">
        {broken.length > 0 && (
          <Notice tone="error">
            Hay que volver a conectar: {broken.map((a) => a.name).join(", ")}. <Link href="/admin/social/accounts">Ir a Cuentas</Link>
          </Notice>
        )}
        {!account && !own.length && (
          <Notice tone="info">
            Todavía no hay cuentas conectadas: puedes planear el calendario, pero nada se publica solo. <Link href="/admin/social/accounts">Conectar las cuentas</Link>
          </Notice>
        )}
        <Card
          title={monthName(month).replace(/^./, (c) => c.toUpperCase())}
          action={
            <span className="a-actions">
              <Link className="a-btn a-btn-sm" href={`/admin/social?month=${addMonths(month, -1)}`}>
                ←
              </Link>
              <Link className="a-btn a-btn-sm" href="/admin/social">
                Hoy
              </Link>
              <Link className="a-btn a-btn-sm" href={`/admin/social?month=${addMonths(month, 1)}`}>
                →
              </Link>
            </span>
          }
        >
          <div className="a-cal">
            {["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"].map((d) => (
              <b key={d}>{d}</b>
            ))}
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} className="a-cal-blank" />
            ))}
            {days.map((day) => (
              <div key={day} className={day === today ? "is-today" : undefined}>
                {day >= today ? (
                  <Link className="a-cal-day" href={`/admin/social/new?day=${day}`} title="Programar este día">
                    {Number(day.slice(8))}
                  </Link>
                ) : (
                  <span className="a-cal-day a-muted">{Number(day.slice(8))}</span>
                )}
                {posts
                  .filter((p) => p.day === day)
                  .map((p) => (
                    <Link key={p.post.id} className={`a-chip a-badge-${POST_STATUS[p.post.status].tone}`} href={`/admin/social/${p.post.id}`} title={`${p.content.title}${p.account ? ` · ${p.account}` : ""} · ${POST_STATUS[p.post.status].label}`}>
                      {p.time} {short(p.post.network)} · {p.product?.name ?? (p.content.productSlug || "Tienda")}
                    </Link>
                  ))}
              </div>
            ))}
          </div>
        </Card>
        <Card title="Publicaciones del mes" action={account ? <ActionForm action={sync} submit="Actualizar Buffer" buttonClass="a-btn a-btn-sm" className="a-inline" /> : undefined}>
          {posts.length === 0 ? (
            <Empty>Nada programado este mes.</Empty>
          ) : (
            <div className="a-table-wrap">
              <table className="a-table">
                <tbody>
                  {posts.map((p) => (
                    <tr key={p.post.id}>
                      <td>
                        {dayName(p.day)} · {p.time}
                      </td>
                      <td>
                        {NETWORKS.find((n) => n.key === p.post.network)!.label}
                        {p.account && <div className="a-small a-muted">{p.account}</div>}
                      </td>
                      <td className="a-wrap">
                        <Link className="a-row-link" href={`/admin/social/${p.post.id}`}>
                          {p.product?.name ?? (p.content.productSlug || "Tienda")}
                        </Link>{" "}
                        <span className="a-muted">{p.content.title}</span>
                        {p.content.productSlug && p.product?.status !== "published" && <span className="a-small a-muted"> · el reloj no está publicado en la tienda</span>}
                        {p.post.error && <div className="a-small a-note-error">{p.post.error}</div>}
                      </td>
                      <td>
                        <Badge tone={POST_STATUS[p.post.status].tone}>{POST_STATUS[p.post.status].label}</Badge>
                      </td>
                      <td>
                        {(p.post.status === "planned" || p.post.status === "failed" || p.post.status === "inbox") && p.post.scheduledAt < new Date() && (
                          <form action={markPublished}>
                            <input type="hidden" name="id" value={p.post.id} />
                            <button className="a-btn a-btn-sm">Ya lo subí</button>
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
