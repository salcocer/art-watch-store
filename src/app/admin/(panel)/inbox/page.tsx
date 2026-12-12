import { and, desc, eq, type SQL } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead, Tabs } from "@/components/admin/ui";
import { getDb } from "@/db";
import { messages } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { ago } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Mensajes" };

const TONE = { new: "teal", answered: "green", closed: "grey" } as const;
const LABEL = { new: "Nuevo", answered: "Respondido", closed: "Cerrado" } as const;

export default async function InboxPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePermission("inbox");
  const { tab = "open" } = await searchParams;
  const db = await getDb();
  const where: SQL[] = [eq(messages.spam, tab === "spam")];
  if (tab === "open") where.push(eq(messages.status, "new"));
  if (tab === "answered") where.push(eq(messages.status, "answered"));
  const rows = await db.select().from(messages).where(and(...where)).orderBy(desc(messages.createdAt)).limit(200);
  return (
    <>
      <PageHead title="Mensajes" sub="Lo que llega por el formulario de contacto. Los encargos a medida están en Encargos." />
      <Tabs
        current={tab}
        tabs={[
          { key: "open", label: "Sin responder", href: "/admin/inbox?tab=open" },
          { key: "answered", label: "Respondidos", href: "/admin/inbox?tab=answered" },
          { key: "all", label: "Todos", href: "/admin/inbox?tab=all" },
          { key: "spam", label: "Spam", href: "/admin/inbox?tab=spam" },
        ]}
      />
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>Nada por aquí.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              {rows.map((m) => (
                <tr key={m.id}>
                  <td>
                    <Link className="a-row-link" href={`/admin/inbox/${m.id}`}>
                      {m.name}
                    </Link>
                    <div className="a-small a-muted">{m.email}</div>
                  </td>
                  <td className="a-wrap">{m.body.slice(0, 140)}{m.body.length > 140 ? "…" : ""}</td>
                  <td>
                    <Badge tone={TONE[m.status]}>{LABEL[m.status]}</Badge>
                  </td>
                  <td className="a-muted">{ago(m.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
