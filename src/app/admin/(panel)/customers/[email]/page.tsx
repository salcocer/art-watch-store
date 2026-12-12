import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { commissions, messages, orders, subscribers } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { COMMISSION_STATUS, day, eur, orderNumber, ORDER_STATUS } from "@/lib/admin/format";
import { eraseCustomer } from "../actions";

export const metadata: Metadata = { title: "Cliente" };

export default async function CustomerPage({ params }: { params: Promise<{ email: string }> }) {
  await requirePermission("customers");
  const email = decodeURIComponent((await params).email).toLowerCase();
  const db = await getDb();
  const [os, ms, cs, [sub]] = await Promise.all([
    db.select().from(orders).where(eq(orders.email, email)).orderBy(desc(orders.createdAt)),
    db.select().from(messages).where(eq(messages.email, email)).orderBy(desc(messages.createdAt)),
    db.select().from(commissions).where(eq(commissions.email, email)).orderBy(desc(commissions.createdAt)),
    db.select().from(subscribers).where(eq(subscribers.email, email)),
  ]);
  const spent = os.reduce((n, o) => n + o.total - o.refunded, 0);
  const name = os.find((o) => o.name)?.name ?? cs[0]?.name ?? ms[0]?.name ?? email;
  return (
    <>
      <PageHead title={name} sub={`${email} · ${os.length} pedidos · ${eur(spent)} gastado`}>
        <a className="a-btn" href={`/api/admin/export/customer?email=${encodeURIComponent(email)}`}>
          Exportar sus datos (CSV)
        </a>
      </PageHead>
      <div className="a-grid a-grid-side">
        <div className="a-stack">
          <Card title="Pedidos">
            {os.length === 0 ? (
              <p className="a-muted">Sin pedidos.</p>
            ) : (
              <table className="a-table">
                <tbody>
                  {os.map((o) => (
                    <tr key={o.id}>
                      <td>
                        <Link href={`/admin/orders/${o.id}`}>{orderNumber(o.id)}</Link>
                      </td>
                      <td>{day(o.createdAt)}</td>
                      <td className="num">{eur(o.total)}</td>
                      <td>
                        <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
          {cs.length > 0 && (
            <Card title="Encargos">
              {cs.map((c) => (
                <p key={c.id}>
                  <Link href={`/admin/commissions/${c.id}`}>Encargo #{c.id}</Link> <Badge tone={COMMISSION_STATUS[c.status].tone}>{COMMISSION_STATUS[c.status].label}</Badge>
                </p>
              ))}
            </Card>
          )}
          {ms.length > 0 && (
            <Card title="Mensajes">
              {ms.map((m) => (
                <p key={m.id}>
                  <Link href={`/admin/inbox/${m.id}`}>{day(m.createdAt)}</Link>: {m.body.slice(0, 120)}
                </p>
              ))}
            </Card>
          )}
        </div>
        <div className="a-stack">
          <Card title="Newsletter">{sub ? (sub.unsubscribedAt ? `Se dio de baja el ${day(sub.unsubscribedAt)}.` : `Suscrito desde el ${day(sub.consentAt)}.`) : "No está suscrito."}</Card>
          <Card title="Borrar sus datos (derecho de supresión)">
            <ActionForm action={eraseCustomer} submit="Borrar datos personales" buttonClass="a-btn a-btn-danger">
              <input type="hidden" name="email" value={email} />
              <p className="a-small a-muted">Quita nombre, email, teléfono, dirección, mensajes y suscripción. Los importes de los pedidos se conservan sin datos personales, como exige la ley fiscal. No se puede deshacer.</p>
              <input name="confirm" placeholder="Escribe el email para confirmar" autoComplete="off" />
            </ActionForm>
          </Card>
        </div>
      </div>
    </>
  );
}
