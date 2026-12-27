import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminSessions, adminUsers } from "@/db/schema";
import { can, requireAdmin } from "@/lib/admin/dal";
import { ago, ROLE_LABEL } from "@/lib/admin/format";
import { googleClientId } from "@/lib/admin/google";
import { changePassword, connectGoogle, disconnectGoogle, restartTwoFactor, saveNotifications, signOutOthers } from "./actions";

export const metadata: Metadata = { title: "Mi cuenta" };

const GOOGLE_RESULT: Record<string, { ok?: boolean; text: string }> = {
  connected: { ok: true, text: "Cuenta de Google conectada. Ya puedes usarla para entrar." },
  taken: { text: "Esa cuenta de Google ya la usa otra persona del equipo." },
  cancelled: { text: "No se ha dado permiso en Google, así que la cuenta no se ha conectado." },
  expired: { text: "La conexión con Google ha caducado. Vuelve a intentarlo." },
  failed: { text: "Google no ha podido confirmar la cuenta. Vuelve a intentarlo." },
};

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  const admin = await requireAdmin();
  const db = await getDb();
  const [[user], sessions, googleOn] = await Promise.all([
    db.select().from(adminUsers).where(eq(adminUsers.id, admin.id)),
    db.select().from(adminSessions).where(eq(adminSessions.userId, admin.id)).orderBy(desc(adminSessions.lastSeenAt)),
    googleClientId(),
  ]);
  const { google } = await searchParams;
  const result = google ? GOOGLE_RESULT[google] : undefined;
  const types = [
    { key: "order", label: "Pedidos nuevos y pagos fallidos", show: can(admin.role, "orders") },
    { key: "commission", label: "Encargos a medida", show: can(admin.role, "commissions") },
    { key: "message", label: "Mensajes del formulario de contacto", show: can(admin.role, "inbox") },
    { key: "alert", label: "Avisos: retrasos, stock, disputas, umbral de IVA", show: can(admin.role, "settings") || can(admin.role, "production") },
  ].filter((t) => t.show);

  return (
    <>
      <PageHead title="Mi cuenta" sub={`${admin.name} · ${admin.email} · ${ROLE_LABEL[admin.role]}`} />
      <div className="a-grid a-grid-2">
        <Card title="Emails que quiero recibir">
          <ActionForm action={saveNotifications} submit="Guardar" buttonClass="a-btn">
            {types.map((t) => (
              <label key={t.key} className="a-check">
                <input type="checkbox" name="notify" value={t.key} defaultChecked={user?.notify.includes(t.key)} /> {t.label}
              </label>
            ))}
            <p className="a-small a-muted">Todas aparecen igualmente en Notificaciones.</p>
          </ActionForm>
        </Card>
        <Card title="Cambiar contraseña">
          <ActionForm action={changePassword} submit="Cambiar contraseña" buttonClass="a-btn" resetOnSuccess>
            <input name="current" type="password" placeholder="Contraseña actual" autoComplete="current-password" required />
            <input name="password" type="password" placeholder="Nueva (mínimo 12 caracteres)" minLength={12} autoComplete="new-password" required />
            <input name="confirm" type="password" placeholder="Repite la nueva" minLength={12} autoComplete="new-password" required />
          </ActionForm>
        </Card>
        {(googleOn || user?.googleSub) && (
          <Card title="Entrar con Google">
            {result && (
              <p className={`a-note ${result.ok ? "a-note-ok" : "a-note-error"}`} style={{ marginBottom: 12 }}>
                {result.text}
              </p>
            )}
            {user?.googleSub ? (
              <form action={disconnectGoogle} className="a-form">
                <p>
                  Conectada: <strong>{user.googleEmail}</strong>
                </p>
                <p className="a-small a-muted">En la página de entrada, «Continuar con Google» sustituye a tu contraseña. Después te pide el código de tu app, como siempre.</p>
                <div>
                  <button className="a-btn">Desconectar</button>
                </div>
              </form>
            ) : (
              <ActionForm action={connectGoogle} submit="Conectar Google" buttonClass="a-btn">
                <p className="a-small a-muted">Conecta tu cuenta de Google para entrar sin escribir la contraseña. Seguirás necesitando el código de tu app, y tu contraseña seguirá funcionando.</p>
                <input name="current" type="password" placeholder="Contraseña" autoComplete="current-password" required />
              </ActionForm>
            )}
          </Card>
        )}
        <Card title="Dispositivos con sesión abierta">
          <table className="a-table">
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td className="a-wrap a-small">{s.userAgent?.slice(0, 80) ?? "Dispositivo"}</td>
                  <td className="a-muted">{ago(s.lastSeenAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {sessions.length > 1 && (
            <form action={signOutOthers} style={{ marginTop: 10 }}>
              <button className="a-btn">Cerrar las demás sesiones</button>
            </form>
          )}
        </Card>
        <Card title="Teléfono nuevo">
          <ActionForm action={restartTwoFactor} submit="Configurar la app otra vez" buttonClass="a-btn">
            <p className="a-small a-muted">Si cambias de teléfono, vuelve a escanear el código QR. Te pedirá tu contraseña.</p>
            <input name="current" type="password" placeholder="Contraseña" autoComplete="current-password" required />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
