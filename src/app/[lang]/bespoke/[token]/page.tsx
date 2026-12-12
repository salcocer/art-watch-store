import { asc, desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDb } from "@/db";
import { commissionMessages, commissionSketches, orders } from "@/db/schema";
import { getDict } from "@/i18n/get";
import { findByToken, depositOf } from "@/lib/commissions";
import { decideSketch, pay, sendMessage } from "./actions";

export const metadata: Metadata = { title: "Bespoke", robots: { index: false } };

const TEXT = {
  es: {
    title: "Tu encargo a medida",
    steps: ["Solicitud", "Presupuesto", "Señal", "Boceto", "Pago final", "Enviado"],
    waitingQuote: "Estamos mirando tu idea. Te enviaremos el presupuesto en uno o dos días.",
    quote: "Presupuesto",
    price: "Precio",
    deposit: "Señal para empezar",
    balance: "Pago final",
    days: "Plazo",
    daysUnit: "días laborables desde que apruebes el boceto",
    payDeposit: "Pagar la señal",
    payBalance: "Pagar y recibir el reloj",
    paid: "Pagado",
    thanksDeposit: "¡Gracias! Hemos recibido la señal. Te enviaremos el boceto muy pronto.",
    thanksBalance: "¡Gracias! Pago recibido. Tu reloj sale del taller en cuanto esté terminado.",
    sketches: "Bocetos",
    approve: "Me encanta, adelante",
    changes: "Pedir cambios",
    feedback: "¿Qué cambiarías?",
    approved: "Aprobado",
    changesAsked: "Has pedido cambios",
    messages: "Mensajes",
    you: "Tú",
    send: "Enviar mensaje",
    shipped: "Tu reloj ya va de camino.",
    declined: "Este encargo está cerrado. Si quieres retomarlo, escríbenos.",
  },
  en: {
    title: "Your bespoke commission",
    steps: ["Request", "Quote", "Deposit", "Sketch", "Final payment", "Shipped"],
    waitingQuote: "We're looking at your idea. We'll send your quote within a day or two.",
    quote: "Quote",
    price: "Price",
    deposit: "Deposit to start",
    balance: "Final payment",
    days: "Time",
    daysUnit: "business days after you approve the sketch",
    payDeposit: "Pay the deposit",
    payBalance: "Pay and get your watch",
    paid: "Paid",
    thanksDeposit: "Thank you! We've received your deposit. We'll send your sketch very soon.",
    thanksBalance: "Thank you! Payment received. Your watch ships as soon as it's finished.",
    sketches: "Sketches",
    approve: "Love it, go ahead",
    changes: "Ask for changes",
    feedback: "What would you change?",
    approved: "Approved",
    changesAsked: "You asked for changes",
    messages: "Messages",
    you: "You",
    send: "Send message",
    shipped: "Your watch is on its way.",
    declined: "This commission is closed. If you'd like to pick it up again, write to us.",
  },
};

const STEP = { new: 0, quoted: 1, deposit_paid: 2, sketch_sent: 3, sketch_approved: 3, balance_paid: 4, shipped: 5, declined: 0 } as const;

type Props = { params: Promise<{ token: string }>; searchParams: Promise<{ paid?: string }> };

export default async function BespokeStatusPage({ params, searchParams }: Props) {
  const { lang } = await getDict();
  const { token } = await params;
  const { paid } = await searchParams;
  const c = await findByToken(token);
  if (!c) notFound();
  const x = TEXT[lang];
  const db = await getDb();
  const [sketches, thread, order] = await Promise.all([
    db.select().from(commissionSketches).where(eq(commissionSketches.commissionId, c.id)).orderBy(desc(commissionSketches.createdAt)),
    db.select().from(commissionMessages).where(eq(commissionMessages.commissionId, c.id)).orderBy(asc(commissionMessages.createdAt)),
    c.orderId ? db.select().from(orders).where(eq(orders.id, c.orderId)) : Promise.resolve([]),
  ]);
  const money = (cents: number) => new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-IE", { style: "currency", currency: "EUR" }).format(cents / 100);
  const step = STEP[c.status];
  const q = c.quote;
  const deposit = q ? (c.depositCents ?? depositOf(q)) : 0;

  return (
    <section className="policy" style={{ width: "min(760px, 100% - 32px)" }}>
      <h1>{x.title}</h1>
      <p className="policy-sub">#{c.id} · {c.name}</p>

      <ol style={{ display: "flex", flexWrap: "wrap", gap: 8, listStyle: "none", padding: 0, margin: "24px 0", justifyContent: "center" }}>
        {x.steps.map((s, i) => (
          <li key={s} style={{ padding: "6px 12px", borderRadius: 20, fontSize: 13, fontWeight: 600, background: i <= step && c.status !== "declined" ? "var(--teal)" : "var(--panel)", color: i <= step && c.status !== "declined" ? "#062a2b" : "var(--muted)" }}>
            {i + 1}. {s}
          </li>
        ))}
      </ol>

      {paid === "deposit" && <p className="form-success" style={{ textAlign: "center" }}>{x.thanksDeposit}</p>}
      {paid === "balance" && <p className="form-success" style={{ textAlign: "center" }}>{x.thanksBalance}</p>}
      {c.status === "declined" && <p style={{ textAlign: "center" }}>{x.declined}</p>}
      {c.status === "shipped" && <p style={{ textAlign: "center" }}>{x.shipped} {order[0]?.trackingNumber && `(${order[0].trackingNumber})`}</p>}

      <h2>{x.quote}</h2>
      {!q ? (
        <p>{x.waitingQuote}</p>
      ) : (
        <>
          <table>
            <tbody>
              <tr>
                <td>{x.price}</td>
                <td>{money(q.priceCents)}</td>
              </tr>
              <tr>
                <td>{x.deposit}</td>
                <td>
                  {money(deposit)} {c.depositPaidAt && `· ${x.paid} ✓`}
                </td>
              </tr>
              <tr>
                <td>{x.balance}</td>
                <td>
                  {money(q.priceCents - deposit)} {c.balancePaidAt && `· ${x.paid} ✓`}
                </td>
              </tr>
              <tr>
                <td>{x.days}</td>
                <td>
                  {q.buildDays} {x.daysUnit}
                </td>
              </tr>
            </tbody>
          </table>
          {q.notes && <p style={{ whiteSpace: "pre-wrap" }}>{q.notes}</p>}
          {c.status === "quoted" && (
            <form action={pay} style={{ textAlign: "center", margin: "16px 0" }}>
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="kind" value="deposit" />
              <button className="btn btn-teal">{x.payDeposit}</button>
            </form>
          )}
          {c.status === "sketch_approved" && !c.balancePaidAt && (
            <form action={pay} style={{ textAlign: "center", margin: "16px 0" }}>
              <input type="hidden" name="token" value={token} />
              <input type="hidden" name="kind" value="balance" />
              <button className="btn btn-teal">{x.payBalance}</button>
            </form>
          )}
        </>
      )}

      {sketches.length > 0 && (
        <>
          <h2>{x.sketches}</h2>
          {sketches.map((s) => (
            <div key={s.id} style={{ marginBottom: 24 }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- uploaded sketch */}
              <img src={s.url} alt={x.sketches} style={{ width: "100%", borderRadius: 8 }} />
              {s.status === "approved" && <p>✓ {x.approved}</p>}
              {s.status === "changes" && (
                <p>
                  {x.changesAsked}: «{s.feedback}»
                </p>
              )}
              {s.status === "sent" && (
                <form action={decideSketch} style={{ display: "grid", gap: 8, marginTop: 8 }}>
                  <input type="hidden" name="token" value={token} />
                  <input type="hidden" name="sketch" value={s.id} />
                  <textarea name="feedback" rows={3} placeholder={x.feedback} style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }} />
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                    <button className="btn btn-teal" name="decision" value="approve">
                      {x.approve}
                    </button>
                    <button className="btn btn-navy" name="decision" value="changes">
                      {x.changes}
                    </button>
                  </div>
                </form>
              )}
            </div>
          ))}
        </>
      )}

      <h2>{x.messages}</h2>
      {thread.map((m) => (
        <p key={m.id} style={{ whiteSpace: "pre-wrap" }}>
          <strong>{m.from === "customer" ? x.you : "Nanudi"}:</strong> {m.body}
        </p>
      ))}
      <form action={sendMessage} style={{ display: "grid", gap: 8, marginTop: 12 }}>
        <input type="hidden" name="token" value={token} />
        <textarea name="body" rows={3} required style={{ width: "100%", padding: 10, borderRadius: 6, border: "1px solid var(--line)", font: "inherit" }} />
        <div>
          <button className="btn btn-navy">{x.send}</button>
        </div>
      </form>
    </section>
  );
}
