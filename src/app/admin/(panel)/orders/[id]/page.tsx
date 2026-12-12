import { asc, desc, eq, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, PageHead, Thumb } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminUsers, orderEvents, orderItems, orders, products, returns } from "@/db/schema";
import { can, requirePermission } from "@/lib/admin/dal";
import { CARRIERS, countryName, dateTime, daysLeft, day, eur, orderNumber, ORDER_STATUS, RETURN_STATUS, trackingUrl } from "@/lib/admin/format";
import { getStoreSettings } from "@/lib/catalog-server";
import { assign, cancelOrder, markDelivered, markReady, refund, saveNotes, setStage, ship, startProduction } from "../actions";
import { FinishedPhoto } from "./finished-photo";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: `Pedido ${orderNumber(Number((await params).id))}` };
}

export default async function OrderPage({ params }: Props) {
  const admin = await requirePermission("orders");
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, id));
  if (!order) notFound();
  const [items, events, team, rets, store] = await Promise.all([
    db
      .select({ item: orderItems, photos: products.photos, edition: products.edition })
      .from(orderItems)
      .leftJoin(products, eq(products.slug, orderItems.productSlug))
      .where(eq(orderItems.orderId, id))
      .orderBy(asc(orderItems.id)),
    db.select({ e: orderEvents, who: adminUsers.name }).from(orderEvents).leftJoin(adminUsers, eq(adminUsers.id, orderEvents.actorId)).where(eq(orderEvents.orderId, id)).orderBy(desc(orderEvents.createdAt)),
    db.select({ id: adminUsers.id, name: adminUsers.name, role: adminUsers.role }).from(adminUsers).where(isNull(adminUsers.disabledAt)),
    db.select().from(returns).where(eq(returns.orderId, id)),
    getStoreSettings(),
  ]);
  const st = ORDER_STATUS[order.status];
  const left = ["paid", "in_production"].includes(order.status) ? daysLeft(order.dueAt) : null;
  const a = order.shippingAddress;
  const track = trackingUrl(order.carrier, order.trackingNumber);
  const stripeUrl = order.paymentIntentId ? `https://dashboard.stripe.com/${order.livemode ? "" : "test/"}payments/${order.paymentIntentId}` : null;
  const canRefund = can(admin.role, "orders.refund");
  const workshop = team.filter((u) => u.role !== "support");
  const remaining = order.total - order.refunded;

  return (
    <>
      <PageHead
        title={`Pedido ${orderNumber(order.id)}`}
        sub={
          <>
            <Badge tone={st.tone}>{st.label}</Badge> {order.kind === "commission" && <Badge tone="navy">Encargo a medida</Badge>} Creado el {dateTime(order.createdAt)}
            {order.productionStage && order.status === "in_production" && <> · Fase: {order.productionStage}</>}
          </>
        }
      >
        <Link className="a-btn" href={`/admin/orders/${order.id}/slip`}>
          Albarán
        </Link>
        {stripeUrl && (
          <a className="a-btn" href={stripeUrl} target="_blank" rel="noreferrer">
            Ver en Stripe ↗
          </a>
        )}
      </PageHead>

      {order.oversold && <p className="a-note a-note-error" style={{ marginBottom: 16 }}>Se vendió más de lo que había en stock. Decide si se puede pintar otro o reembolsa al cliente.</p>}
      {order.status === "payment_failed" && <p className="a-note a-note-error" style={{ marginBottom: 16 }}>El pago no se completó. No prepares este pedido.</p>}
      {order.status === "awaiting_payment" && <p className="a-note" style={{ marginBottom: 16 }}>Esperando a que el banco confirme el pago. No empieces todavía.</p>}

      <div className="a-grid a-grid-side">
        <div className="a-stack">
          <Card title="Artículos">
            <table className="a-table">
              <tbody>
                {items.map(({ item, photos }) => (
                  <tr key={item.id}>
                    <td style={{ width: 56 }}>
                      <Thumb src={photos?.[0]?.url} alt={item.name} />
                    </td>
                    <td className="a-wrap">
                      <strong>{item.name}</strong>
                      {item.editionNumbers?.length ? <div className="a-small">Edición nº {item.editionNumbers.join(", ")}</div> : null}
                      {item.productSlug && can(admin.role, "products") && (
                        <div className="a-small">
                          <Link href={`/admin/products/${item.productSlug}`}>Ver producto</Link>
                        </div>
                      )}
                    </td>
                    <td className="num">× {item.quantity}</td>
                    <td className="num">{eur(item.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="a-kv" style={{ marginTop: 12 }}>
              <dt>Subtotal</dt>
              <dd>{eur(order.subtotal)}</dd>
              {order.discount > 0 && (
                <>
                  <dt>Descuento</dt>
                  <dd>
                    −{eur(order.discount)} {order.promoCode && <Badge>{order.promoCode}</Badge>}
                  </dd>
                </>
              )}
              <dt>Envío</dt>
              <dd>{order.shippingAmount ? eur(order.shippingAmount) : "Gratis"}</dd>
              <dt>Total</dt>
              <dd>
                <strong>{eur(order.total)}</strong> <span className="a-muted">(IVA incluido: {eur(order.tax)})</span>
              </dd>
              {order.presentmentCurrency && (
                <>
                  <dt>Pagado en</dt>
                  <dd>{eur(order.presentmentTotal, order.presentmentCurrency)}</dd>
                </>
              )}
              {order.refunded > 0 && (
                <>
                  <dt>Reembolsado</dt>
                  <dd>{eur(order.refunded)}</dd>
                </>
              )}
              {order.fee != null && (
                <>
                  <dt>Comisión Stripe</dt>
                  <dd>{eur(order.fee)}</dd>
                </>
              )}
            </dl>
          </Card>

          {order.giftNote && (
            <div className="a-gift">
              Nota de regalo: «{order.giftNote}»
            </div>
          )}

          {can(admin.role, "production") && ["paid", "in_production", "ready"].includes(order.status) && (
            <Card title="Producción">
              <div className="a-stack">
                <p>
                  Plazo: {day(order.dueAt)}{" "}
                  {left !== null && (left < 0 ? <Badge tone="red">{-left} días tarde</Badge> : left <= 2 ? <Badge tone="amber">quedan {left} días</Badge> : <Badge>quedan {left} días</Badge>)}
                </p>
                {order.status === "paid" && (
                  <ActionForm action={startProduction} submit="Empezar producción" className="a-inline">
                    <input type="hidden" name="id" value={order.id} />
                  </ActionForm>
                )}
                {order.status !== "ready" && (
                  <ActionForm action={setStage} submit="Cambiar fase" buttonClass="a-btn">
                    <input type="hidden" name="id" value={order.id} />
                    <label className="a-field">
                      <span>Fase</span>
                      <select name="stage" defaultValue={order.productionStage ?? store.stages[0]}>
                        {store.stages.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                  </ActionForm>
                )}
                <ActionForm action={assign} submit="Asignar" buttonClass="a-btn">
                  <input type="hidden" name="id" value={order.id} />
                  <label className="a-field">
                    <span>Quién lo hace</span>
                    <select name="assignee" defaultValue={order.assigneeId ?? ""}>
                      <option value="">Sin asignar</option>
                      {workshop.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </ActionForm>
                <FinishedPhoto orderId={order.id} photo={order.finishedPhoto} />
                {order.status !== "ready" && (
                  <ActionForm action={markReady} submit="Marcar como listo para enviar" buttonClass="a-btn a-btn-teal">
                    <input type="hidden" name="id" value={order.id} />
                    <label className="a-check">
                      <input type="checkbox" name="notify" defaultChecked={Boolean(order.email)} /> Avisar al cliente por email
                      {order.finishedPhoto ? " (con la foto)" : ""}
                    </label>
                  </ActionForm>
                )}
              </div>
            </Card>
          )}

          {["paid", "in_production", "ready", "shipped"].includes(order.status) && (
            <Card title={order.status === "shipped" ? "Envío" : "Enviar"}>
              {order.trackingNumber && (
                <p style={{ marginBottom: 10 }}>
                  {CARRIERS[order.carrier ?? ""]?.name ?? order.carrier}: {track ? <a href={track} target="_blank" rel="noreferrer">{order.trackingNumber} ↗</a> : order.trackingNumber} · {dateTime(order.shippedAt)}
                </p>
              )}
              <ActionForm action={ship} submit={order.status === "shipped" ? "Corregir seguimiento y reenviar email" : "Marcar como enviado y avisar al cliente"}>
                <input type="hidden" name="id" value={order.id} />
                <div className="a-form-row">
                  <label className="a-field">
                    <span>Transporte</span>
                    <select name="carrier" defaultValue={order.carrier ?? "correos"}>
                      {Object.entries(CARRIERS).map(([k, c]) => (
                        <option key={k} value={k}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="a-field">
                    <span>Número de seguimiento</span>
                    <input name="tracking" defaultValue={order.trackingNumber ?? ""} required />
                  </label>
                </div>
              </ActionForm>
              {order.status === "shipped" && (
                <ActionForm action={markDelivered} submit="Marcar como entregado" buttonClass="a-btn" className="a-inline">
                  <input type="hidden" name="id" value={order.id} />
                </ActionForm>
              )}
            </Card>
          )}

          <Card title="Historia">
            <ol className="a-timeline">
              {events.map(({ e, who }) => (
                <li key={e.id}>
                  <div>
                    {e.message}
                    <time>
                      {dateTime(e.createdAt)}
                      {who ? ` · ${who}` : ""}
                    </time>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="a-stack">
          <Card title="Cliente">
            <dl className="a-kv">
              <dt>Nombre</dt>
              <dd>{order.name ?? "—"}</dd>
              <dt>Email</dt>
              <dd>{order.email ? <a href={`mailto:${order.email}`}>{order.email}</a> : "—"}</dd>
              <dt>Teléfono</dt>
              <dd>{order.phone ?? "—"}</dd>
              <dt>Idioma</dt>
              <dd>{order.locale === "en" ? "Inglés" : "Español"}</dd>
            </dl>
            {order.email && can(admin.role, "customers") && (
              <p style={{ marginTop: 10 }}>
                <Link href={`/admin/customers/${encodeURIComponent(order.email)}`}>Ver todos sus pedidos</Link>
              </p>
            )}
          </Card>
          <Card title="Dirección de envío">
            {a ? (
              <address style={{ fontStyle: "normal" }}>
                {a.name}
                <br />
                {a.line1}
                {a.line2 && (
                  <>
                    <br />
                    {a.line2}
                  </>
                )}
                <br />
                {a.postal_code} {a.city}
                {a.state && `, ${a.state}`}
                <br />
                {countryName(a.country)}
              </address>
            ) : (
              <p className="a-muted">{order.kind === "commission" ? "Se pide con el pago final." : "Sin dirección."}</p>
            )}
          </Card>

          <Card title="Notas internas">
            <ActionForm action={saveNotes} submit="Guardar notas" buttonClass="a-btn">
              <input type="hidden" name="id" value={order.id} />
              <textarea name="notes" defaultValue={order.notes ?? ""} placeholder="Solo las ve el equipo." />
            </ActionForm>
          </Card>

          {rets.length > 0 && (
            <Card title="Devoluciones">
              {rets.map((r) => (
                <p key={r.id}>
                  <Link href={`/admin/returns/${r.id}`}>Devolución {r.id}</Link> <Badge tone={RETURN_STATUS[r.status].tone}>{RETURN_STATUS[r.status].label}</Badge>
                </p>
              ))}
            </Card>
          )}
          {["shipped", "delivered"].includes(order.status) && (
            <Link className="a-btn" href={`/admin/returns/new?order=${order.id}`}>
              Registrar una devolución
            </Link>
          )}

          {canRefund && order.paymentIntentId && remaining > 0 && (
            <Card title="Reembolso">
              <ActionForm action={refund} submit="Reembolsar en Stripe" buttonClass="a-btn a-btn-danger">
                <input type="hidden" name="id" value={order.id} />
                <label className="a-field">
                  <span>Importe en euros (máx. {eur(remaining)})</span>
                  <input name="amount" inputMode="decimal" defaultValue={(remaining / 100).toFixed(2)} required />
                </label>
                <label className="a-field">
                  <span>Motivo</span>
                  <select name="reason">
                    <option value="requested_by_customer">Lo pide el cliente</option>
                    <option value="duplicate">Pago duplicado</option>
                    <option value="fraudulent">Fraude</option>
                  </select>
                </label>
                <label className="a-check">
                  <input type="checkbox" name="restock" /> Devolver las piezas al stock (solo si es el reembolso total)
                </label>
                <label className="a-check">
                  <input type="checkbox" name="confirm" /> Confirmo el reembolso. No se puede deshacer.
                </label>
              </ActionForm>
            </Card>
          )}
          {canRefund && !["shipped", "delivered", "cancelled", "refunded"].includes(order.status) && (
            <Card title="Cancelar pedido">
              <ActionForm action={cancelOrder} submit="Cancelar pedido" buttonClass="a-btn a-btn-danger">
                <input type="hidden" name="id" value={order.id} />
                <p className="a-small a-muted">Si está pagado, reembolsa primero. Las piezas vuelven al stock.</p>
                <label className="a-check">
                  <input type="checkbox" name="confirm" /> Confirmo la cancelación.
                </label>
              </ActionForm>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

