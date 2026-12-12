import { count, desc, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { subscribers } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { day } from "@/lib/admin/format";
import { unsubscribe } from "../actions";
import { MarketingTabs } from "../tabs";

export const metadata: Metadata = { title: "Newsletter" };

export default async function NewsletterPage() {
  await requirePermission("marketing");
  const db = await getDb();
  const [rows, [active]] = await Promise.all([
    db.select().from(subscribers).orderBy(desc(subscribers.consentAt)).limit(500),
    db.select({ n: count() }).from(subscribers).where(isNull(subscribers.unsubscribedAt)),
  ]);
  return (
    <>
      <PageHead title="Marketing" sub={`${active?.n ?? 0} personas suscritas, con la fecha en que dieron su consentimiento.`}>
        <a className="a-btn a-btn-primary" href="/api/admin/export/subscribers" download>
          Descargar CSV
        </a>
      </PageHead>
      <MarketingTabs current="newsletter" />
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>Aún no hay suscriptores.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Idioma</th>
                <th>Origen</th>
                <th>Consentimiento</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.id} style={s.unsubscribedAt ? { opacity: 0.5 } : undefined}>
                  <td>{s.email}</td>
                  <td>{s.locale ?? "—"}</td>
                  <td>{s.source ?? "—"}</td>
                  <td>{day(s.consentAt)}</td>
                  <td>
                    {s.unsubscribedAt ? (
                      <span className="a-small a-muted">Baja el {day(s.unsubscribedAt)}</span>
                    ) : (
                      <form action={unsubscribe}>
                        <input type="hidden" name="id" value={s.id} />
                        <button className="a-btn a-btn-sm">Dar de baja</button>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
