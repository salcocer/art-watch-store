import { desc, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { Badge, Empty, PageHead, Tabs } from "@/components/admin/ui";
import { getDb } from "@/db";
import { commissions, type CommissionStatus } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { ago, COMMISSION_STATUS, eur } from "@/lib/admin/format";

export const metadata: Metadata = { title: "Encargos" };

const GROUPS: Record<string, CommissionStatus[]> = {
  new: ["new"],
  waiting: ["quoted", "sketch_sent"],
  working: ["deposit_paid", "sketch_approved", "balance_paid"],
  done: ["shipped", "declined"],
};

export default async function CommissionsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  await requirePermission("commissions");
  const { status = "open" } = await searchParams;
  const db = await getDb();
  const filter = status === "open" ? [...GROUPS.new!, ...GROUPS.waiting!, ...GROUPS.working!] : GROUPS[status];
  const rows = await db.select().from(commissions).where(filter ? inArray(commissions.status, filter) : undefined).orderBy(desc(commissions.updatedAt));
  return (
    <>
      <PageHead title="Encargos a medida" sub="Solicitud → presupuesto → señal → boceto → pago final → envío. El cliente sigue cada paso en su enlace privado." />
      <Tabs
        current={status}
        tabs={[
          { key: "open", label: "Abiertos", href: "/admin/commissions?status=open" },
          { key: "new", label: "Por responder", href: "/admin/commissions?status=new" },
          { key: "waiting", label: "Esperando al cliente", href: "/admin/commissions?status=waiting" },
          { key: "working", label: "En el taller", href: "/admin/commissions?status=working" },
          { key: "done", label: "Cerrados", href: "/admin/commissions?status=done" },
        ]}
      />
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>No hay encargos aquí.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td>
                    <Link className="a-row-link" href={`/admin/commissions/${c.id}`}>
                      #{c.id} · {c.name}
                    </Link>
                    <div className="a-small a-muted">{c.email}</div>
                  </td>
                  <td className="a-wrap">{c.brief.slice(0, 110)}{c.brief.length > 110 ? "…" : ""}</td>
                  <td className="num">{c.quote ? eur(c.quote.priceCents) : "—"}</td>
                  <td>
                    <Badge tone={COMMISSION_STATUS[c.status].tone}>{COMMISSION_STATUS[c.status].label}</Badge>
                    {c.rights === "existing_character" && (
                      <>
                        {" "}
                        <Badge tone="red">Personaje existente</Badge>
                      </>
                    )}
                  </td>
                  <td className="a-muted">{ago(c.updatedAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

