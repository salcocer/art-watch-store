import { and, desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { revalidatePath } from "next/cache";
import { Empty, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { notifications } from "@/db/schema";
import { requireAdmin } from "@/lib/admin/dal";
import { ago } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Notificaciones" };

async function markAllRead() {
  "use server";
  const admin = await requireAdmin();
  const db = await getDb();
  await db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.userId, admin.id), isNull(notifications.readAt)));
  revalidatePath("/admin", "layout");
}

export default async function NotificationsPage() {
  const admin = await requireAdmin();
  const db = await getDb();
  const rows = await db.select().from(notifications).where(eq(notifications.userId, admin.id)).orderBy(desc(notifications.createdAt)).limit(100);
  return (
    <>
      <PageHead title="Notificaciones" sub="Pedidos, encargos, mensajes y avisos. Elige cuáles te llegan por email en Mi cuenta.">
        <form action={markAllRead}>
          <button className="a-btn">Marcar todo como leído</button>
        </form>
      </PageHead>
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>Sin notificaciones.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              {rows.map((n) => (
                <tr key={n.id} style={n.readAt ? { opacity: 0.6 } : undefined}>
                  <td className="a-wrap">
                    {n.link ? <Link href={n.link}>{n.title}</Link> : n.title}
                    {n.body && <div className="a-small a-muted">{n.body}</div>}
                  </td>
                  <td className="a-muted">{ago(n.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
