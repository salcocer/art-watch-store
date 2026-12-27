import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Empty, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminUsers, auditLog } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { dateTime } from "@/lib/admin/format";
import { SettingsTabs } from "../tabs";

export const metadata: Metadata = { title: "Actividad" };

const ACTION: Record<string, string> = {
  "auth.login": "Ha entrado",
  "auth.2fa_enabled": "Ha activado la verificación en dos pasos",
  "auth.password_changed": "Ha cambiado su contraseña",
  "auth.google_connected": "Ha conectado su cuenta de Google para entrar",
  "auth.google_disconnected": "Ha desconectado su cuenta de Google",
  "team.setup_owner": "Ha creado la cuenta de propietario",
  "team.google_keys": "Ha guardado las claves para entrar con Google",
  "team.invite": "Ha invitado a alguien",
  "team.invite_accepted": "Ha aceptado la invitación",
  "team.invite_revoked": "Ha anulado una invitación",
  "team.role": "Ha cambiado un rol",
  "team.disable": "Ha desactivado una cuenta",
  "team.enable": "Ha reactivado una cuenta",
  "team.reset_2fa": "Ha reiniciado la verificación en dos pasos de alguien",
  "settings.store": "Ha cambiado los ajustes de la tienda",
  "order.refund": "Ha hecho un reembolso",
  "order.cancel": "Ha cancelado un pedido",
  "product.create": "Ha creado un producto",
  "product.delete": "Ha eliminado un producto",
  "social.schedule": "Ha programado una publicación",
  "social.connect": "Ha conectado una cuenta de redes",
  "social.disconnect": "Ha desconectado una cuenta de redes",
  "social.leave_buffer": "Ha pasado las publicaciones de Buffer a las cuentas conectadas",
  "product.update": "Ha cambiado un producto",
  "product.price": "Ha cambiado precios",
  "product.archive": "Ha archivado un producto",
  "stock.adjust": "Ha ajustado stock",
  "collection.create": "Ha creado una colección",
  "collection.update": "Ha cambiado una colección",
  "collection.delete": "Ha eliminado una colección",
  "promo.create": "Ha creado un código de descuento",
  "promo.toggle": "Ha activado o desactivado un código",
  "sale.apply": "Ha aplicado rebajas",
  "homepage.update": "Ha cambiado la portada",
  "homepage.section": "Ha cambiado una sección de la portada",
  "homepage.image": "Ha cambiado una foto de la portada",
  "customer.export": "Ha exportado los datos de un cliente",
  "customer.erase": "Ha anonimizado los datos de un cliente",
  "content.post": "Ha cambiado una entrada del blog",
  "content.page": "Ha cambiado una página",
  "content.translation": "Ha cambiado un texto",
  "commission.quote": "Ha enviado un presupuesto",
  "return.refund": "Ha reembolsado una devolución",
};

export default async function ActivityPage() {
  await requirePermission("team");
  const db = await getDb();
  const rows = await db.select({ a: auditLog, who: adminUsers.name }).from(auditLog).leftJoin(adminUsers, eq(adminUsers.id, auditLog.actorId)).orderBy(desc(auditLog.createdAt)).limit(300);
  return (
    <>
      <PageHead title="Ajustes" sub="Quién ha hecho qué, y cuándo." />
      <SettingsTabs current="activity" />
      {rows.length === 0 ? (
        <div className="a-card">
          <Empty>Sin actividad todavía.</Empty>
        </div>
      ) : (
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              {rows.map(({ a, who }) => (
                <tr key={a.id}>
                  <td className="a-muted">{dateTime(a.createdAt)}</td>
                  <td>{who ?? "—"}</td>
                  <td className="a-wrap">
                    {ACTION[a.action] ?? a.action}
                    {a.targetType && (
                      <span className="a-muted">
                        {" "}
                        · {a.targetType} {a.targetId}
                      </span>
                    )}
                    {a.details && <div className="a-small a-muted">{JSON.stringify(a.details)}</div>}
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
