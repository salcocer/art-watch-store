import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminUsers, commissionMessages, commissions, commissionSketches } from "@/db/schema";
import { can, requirePermission } from "@/lib/admin/dal";
import { COMMISSION_STATUS, dateTime, eur, orderNumber } from "@/lib/admin/format";
import { getStoreSettings } from "@/lib/catalog-server";
import { depositOf, linkFor } from "@/lib/commissions";
import { messageCustomer, sendQuote, updateCommission } from "../actions";
import { ReferenceUpload, SketchUpload } from "./uploads";

export const metadata: Metadata = { title: "Encargo" };

const SKETCH = { sent: ["Pendiente", "amber"], approved: ["Aprobado", "green"], changes: ["Pide cambios", "red"] } as const;

export default async function CommissionPage({ params }: { params: Promise<{ id: string }> }) {
  const admin = await requirePermission("commissions");
  const id = Number((await params).id);
  const db = await getDb();
  const [c] = await db.select().from(commissions).where(eq(commissions.id, id));
  if (!c) notFound();
  const [sketches, thread, store] = await Promise.all([
    db.select().from(commissionSketches).where(eq(commissionSketches.commissionId, id)).orderBy(desc(commissionSketches.createdAt)),
    db.select({ m: commissionMessages, who: adminUsers.name }).from(commissionMessages).leftJoin(adminUsers, eq(adminUsers.id, commissionMessages.authorId)).where(eq(commissionMessages.commissionId, id)).orderBy(asc(commissionMessages.createdAt)),
    getStoreSettings(),
  ]);
  const st = COMMISSION_STATUS[c.status];
  const link = linkFor(c);
  const q = c.quote;

  return (
    <>
      <PageHead
        title={`Encargo #${c.id} · ${c.name}`}
        sub={
          <>
            <Badge tone={st.tone}>{st.label}</Badge> {c.email}
            {c.phone && ` · ${c.phone}`} · {c.locale === "en" ? "Inglés" : "Español"} · {dateTime(c.createdAt)}
          </>
        }
      >
        {link && (
          <a className="a-btn" href={link} target="_blank" rel="noreferrer">
            Página del cliente ↗
          </a>
        )}
        {c.orderId && (
          <Link className="a-btn" href={`/admin/orders/${c.orderId}`}>
            Pedido {orderNumber(c.orderId)}
          </Link>
        )}
      </PageHead>
      <div className="a-grid a-grid-side">
        <div className="a-stack">
          {c.rights === "existing_character" && <Notice tone="error">Basado en un personaje existente: pintarlo y venderlo sin licencia puede traer reclamaciones del propietario.</Notice>}
          <Card title="La idea">
            <p style={{ whiteSpace: "pre-wrap" }}>{c.brief}</p>
            {c.baseModel && <p className="a-small a-muted" style={{ marginTop: 8 }}>Reloj base: {c.baseModel}</p>}
            {c.referenceImages.length > 0 && (
              <div className="a-photos" style={{ marginTop: 12 }}>
                {c.referenceImages.map((u) => (
                  <a key={u} href={u} target="_blank" rel="noreferrer" className="a-photo">
                    {/* eslint-disable-next-line @next/next/no-img-element -- uploaded reference */}
                    <img src={u} alt="Referencia" />
                  </a>
                ))}
              </div>
            )}
            <div style={{ marginTop: 12 }}>
              <ReferenceUpload id={c.id} />
            </div>
          </Card>

          <Card title="Bocetos">
            {sketches.length === 0 ? (
              <p className="a-muted">{c.depositPaidAt ? "Sube el primer boceto cuando lo tengas." : "Los bocetos se envían después de la señal."}</p>
            ) : (
              <div className="a-photos">
                {sketches.map((s) => (
                  <div key={s.id} className="a-photo">
                    {/* eslint-disable-next-line @next/next/no-img-element -- uploaded sketch */}
                    <img src={s.url} alt="Boceto" />
                    <Badge tone={SKETCH[s.status][1]}>{SKETCH[s.status][0]}</Badge>
                    {s.feedback && <span className="a-small">«{s.feedback}»</span>}
                    <span className="a-small a-muted">{dateTime(s.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
            {c.depositPaidAt && !c.balancePaidAt && (
              <div style={{ marginTop: 12 }}>
                <SketchUpload id={c.id} />
              </div>
            )}
          </Card>

          <Card title="Conversación">
            <ol className="a-timeline" style={{ marginBottom: 12 }}>
              {thread.map(({ m, who }) => (
                <li key={m.id}>
                  <div>
                    <strong>{m.from === "customer" ? c.name : (who ?? "Nanudi")}</strong>: <span style={{ whiteSpace: "pre-wrap" }}>{m.body}</span>
                    <time>{dateTime(m.createdAt)}</time>
                  </div>
                </li>
              ))}
            </ol>
            <ActionForm action={messageCustomer} submit="Enviar al cliente" resetOnSuccess>
              <input type="hidden" name="id" value={c.id} />
              <textarea name="body" rows={4} placeholder="Escribe al cliente (le llega por email con su enlace)." />
            </ActionForm>
          </Card>
        </div>

        <div className="a-stack">
          <Card title="Presupuesto">
            {q && (
              <dl className="a-kv" style={{ marginBottom: 12 }}>
                <dt>Precio</dt>
                <dd>{eur(q.priceCents)}</dd>
                <dt>Señal</dt>
                <dd>
                  {eur(c.depositCents ?? depositOf(q))} {c.depositPaidAt ? <Badge tone="green">Pagada {dateTime(c.depositPaidAt)}</Badge> : <Badge tone="amber">Pendiente</Badge>}
                </dd>
                <dt>Pago final</dt>
                <dd>
                  {eur(q.priceCents - (c.depositCents ?? depositOf(q)))} {c.balancePaidAt ? <Badge tone="green">Pagado</Badge> : <Badge>Pendiente</Badge>}
                </dd>
                <dt>Plazo</dt>
                <dd>{q.buildDays} días laborables</dd>
              </dl>
            )}
            {!c.depositPaidAt && can(admin.role, "commissions.quote") && c.status !== "declined" && (
              <ActionForm action={sendQuote} submit={q ? "Enviar presupuesto nuevo" : "Enviar presupuesto"}>
                <input type="hidden" name="id" value={c.id} />
                <div className="a-form-row">
                  <label className="a-field">
                    <span>Precio (€)</span>
                    <input name="price" inputMode="decimal" defaultValue={q ? (q.priceCents / 100).toFixed(2) : ""} required />
                  </label>
                  <label className="a-field">
                    <span>Señal (%)</span>
                    <input name="deposit" type="number" min={0} max={100} defaultValue={q?.depositPercent ?? store.depositPercent} />
                  </label>
                </div>
                <label className="a-field">
                  <span>Días de trabajo</span>
                  <input name="days" type="number" min={1} defaultValue={q?.buildDays ?? store.buildDaysMax + 3} />
                </label>
                <label className="a-field">
                  <span>Notas para el cliente</span>
                  <textarea name="notes" rows={3} defaultValue={q?.notes ?? ""} />
                </label>
              </ActionForm>
            )}
          </Card>
          <Card title="Datos internos">
            <ActionForm action={updateCommission} submit="Guardar" buttonClass="a-btn">
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="op" value="save" />
              <label className="a-field">
                <span>Origen del diseño</span>
                <select name="rights" defaultValue={c.rights}>
                  <option value="own_idea">Idea propia del cliente</option>
                  <option value="existing_character">Personaje existente</option>
                  <option value="unknown">Sin comprobar</option>
                </select>
              </label>
              <textarea name="notes" rows={3} defaultValue={c.notes ?? ""} placeholder="Notas internas" />
            </ActionForm>
          </Card>
          {!["declined", "shipped"].includes(c.status) && !c.depositPaidAt && (
            <ActionForm action={updateCommission} submit="Rechazar el encargo" buttonClass="a-btn a-btn-danger">
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="op" value="decline" />
            </ActionForm>
          )}
        </div>
      </div>
    </>
  );
}
