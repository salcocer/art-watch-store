import { asc, desc, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminUsers, messageReplies, messages, orders } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { dateTime, eur, orderNumber, ORDER_STATUS } from "@/lib/admin/format";
import { reply, setMessageStatus } from "../actions";

const SAVED = [
  { label: "Plazos", es: "Pintamos cada reloj después del pedido: tarda entre 5 y 7 días laborables en salir del taller, y después 1–3 días en llegar dentro de España (3–6 al resto de la UE).", en: "We paint every watch after the order: it takes 5 to 7 business days to leave the studio, then 1–3 days to arrive within Spain (3–6 to the rest of the EU)." },
  { label: "Cuidados", es: "Evita el agua caliente y los perfumes directamente sobre la esfera, y guárdalo en su estuche cuando no lo lleves.", en: "Avoid hot water and perfume directly on the dial, and keep it in its case when you're not wearing it." },
  { label: "Devoluciones", es: "Tienes 14 días desde la entrega para devolver piezas no personalizadas. Responde a este email y te enviamos las instrucciones.", en: "You have 14 days from delivery to return non-personalised pieces. Reply to this email and we'll send you the instructions." },
];

export default async function MessagePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("inbox");
  const id = Number((await params).id);
  const db = await getDb();
  const [m] = await db.select().from(messages).where(eq(messages.id, id));
  if (!m) notFound();
  const [replies, theirOrders] = await Promise.all([
    db.select({ r: messageReplies, who: adminUsers.name }).from(messageReplies).leftJoin(adminUsers, eq(adminUsers.id, messageReplies.authorId)).where(eq(messageReplies.messageId, id)).orderBy(asc(messageReplies.createdAt)),
    db.select().from(orders).where(eq(orders.email, m.email)).orderBy(desc(orders.createdAt)).limit(10),
  ]);
  const es = m.locale !== "en";

  return (
    <>
      <PageHead title={`Mensaje de ${m.name}`} sub={`${m.email}${m.phone ? ` · ${m.phone}` : ""} · ${dateTime(m.createdAt)} · ${es ? "Español" : "Inglés"}`}>
        <form action={setMessageStatus}>
          <input type="hidden" name="id" value={m.id} />
          <input type="hidden" name="status" value={m.status === "closed" ? "new" : "closed"} />
          <button className="a-btn">{m.status === "closed" ? "Reabrir" : "Cerrar"}</button>
        </form>
        <form action={setMessageStatus}>
          <input type="hidden" name="id" value={m.id} />
          <input type="hidden" name="spam" value={m.spam ? "0" : "1"} />
          <button className="a-btn">{m.spam ? "No es spam" : "Marcar como spam"}</button>
        </form>
      </PageHead>
      <div className="a-grid a-grid-side">
        <div className="a-stack">
          <Card>
            <p style={{ whiteSpace: "pre-wrap" }}>{m.body}</p>
          </Card>
          {replies.map(({ r, who }) => (
            <Card key={r.id} title={`Respuesta de ${who ?? "el equipo"} · ${dateTime(r.createdAt)}`}>
              <p style={{ whiteSpace: "pre-wrap" }}>{r.body}</p>
              {!r.sent && <p className="a-small a-muted">No enviada por email.</p>}
            </Card>
          ))}
          <Card title="Responder">
            <ActionForm action={reply} submit="Enviar respuesta" resetOnSuccess>
              <input type="hidden" name="id" value={m.id} />
              <textarea name="body" rows={8} placeholder={es ? "Hola…" : "Hi…"} />
              <details>
                <summary className="a-small">Respuestas guardadas</summary>
                <ul className="a-small">
                  {SAVED.map((s) => (
                    <li key={s.label} style={{ marginTop: 6 }}>
                      <strong>{s.label}:</strong> {es ? s.es : s.en}
                    </li>
                  ))}
                </ul>
              </details>
            </ActionForm>
          </Card>
        </div>
        <Card title="Sus pedidos">
          {theirOrders.length === 0 ? (
            <p className="a-muted">No tiene pedidos con este email.</p>
          ) : (
            theirOrders.map((o) => (
              <p key={o.id} style={{ marginBottom: 6 }}>
                <Link href={`/admin/orders/${o.id}`}>{orderNumber(o.id)}</Link> · {eur(o.total)} <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
              </p>
            ))
          )}
        </Card>
      </div>
    </>
  );
}
