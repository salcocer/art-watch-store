import { and, desc, gt, isNull } from "drizzle-orm";
import type { Metadata } from "next";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminInvites, adminUsers } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { ago, day, ROLE_LABEL } from "@/lib/admin/format";
import { googleCallbackUrl, googleClientId } from "@/lib/admin/google";
import { invite, revokeInvite, saveGoogleLogin, updateMember } from "../actions";
import { SettingsTabs } from "../tabs";

export const metadata: Metadata = { title: "Equipo" };

const ROLE_HELP = {
  owner: "Todo, incluidos reembolsos, precios, equipo y ajustes.",
  workshop: "Pedidos, producción, stock, fotos de productos y encargos. Sin reembolsos ni precios.",
  support: "Mensajes, clientes, estado de pedidos, encargos y contenido. Sin reembolsos.",
};

export default async function TeamPage() {
  const me = await requirePermission("team");
  const db = await getDb();
  const [users, invites, googleId] = await Promise.all([
    db.select().from(adminUsers).orderBy(desc(adminUsers.createdAt)),
    db.select().from(adminInvites).where(and(isNull(adminInvites.usedAt), gt(adminInvites.expiresAt, new Date()))),
    googleClientId(),
  ]);
  return (
    <>
      <PageHead title="Ajustes" sub="Quién puede entrar al panel y qué puede hacer." />
      <SettingsTabs current="team" />
      <div className="a-grid a-grid-side">
        <div className="a-stack">
          <div className="a-table-wrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th>Persona</th>
                  <th>Rol</th>
                  <th>2 pasos</th>
                  <th>Último acceso</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={u.disabledAt ? { opacity: 0.55 } : undefined}>
                    <td>
                      <strong>{u.name}</strong> {u.id === me.id && <Badge>Tú</Badge>} {u.disabledAt && <Badge tone="red">Desactivada</Badge>}
                      <div className="a-small a-muted">{u.email}</div>
                    </td>
                    <td>
                      <ActionForm action={updateMember} className="a-actions" buttonClass="a-btn a-btn-sm" submit="Cambiar">
                        <input type="hidden" name="id" value={u.id} />
                        <input type="hidden" name="op" value="role" />
                        <select name="role" defaultValue={u.role} style={{ width: "auto" }}>
                          {Object.entries(ROLE_LABEL).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </ActionForm>
                    </td>
                    <td>{u.totpEnabled ? <Badge tone="green">Activa</Badge> : <Badge tone="amber">Pendiente</Badge>}</td>
                    <td className="a-muted">{ago(u.lastLoginAt)}</td>
                    <td>
                      {u.id !== me.id && (
                        <div className="a-actions">
                          <ActionForm action={updateMember} className="a-inline" buttonClass="a-btn a-btn-sm" submit={u.disabledAt ? "Reactivar" : "Desactivar"}>
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="op" value={u.disabledAt ? "enable" : "disable"} />
                          </ActionForm>
                          <details>
                            <summary className="a-small">Reiniciar 2 pasos</summary>
                            <ActionForm action={updateMember} buttonClass="a-btn a-btn-sm a-btn-danger" submit="Reiniciar">
                              <input type="hidden" name="id" value={u.id} />
                              <input type="hidden" name="op" value="reset2fa" />
                              <label className="a-check a-small">
                                <input type="checkbox" name="confirm" /> Perdió su teléfono: tendrá que volver a configurarla.
                              </label>
                            </ActionForm>
                          </details>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {invites.length > 0 && (
            <Card title="Invitaciones pendientes">
              {invites.map((i) => (
                <div key={i.id} className="a-actions" style={{ justifyContent: "space-between", marginBottom: 6 }}>
                  <span>
                    {i.name} · {i.email} · {ROLE_LABEL[i.role]} · caduca el {day(i.expiresAt)}
                  </span>
                  <form action={revokeInvite}>
                    <input type="hidden" name="id" value={i.id} />
                    <button className="a-btn a-btn-sm">Anular</button>
                  </form>
                </div>
              ))}
            </Card>
          )}
        </div>
        <div className="a-stack">
          <Card title="Invitar a alguien">
            <ActionForm action={invite} submit="Enviar invitación" resetOnSuccess>
              <label className="a-field">
                <span>Nombre</span>
                <input name="name" required />
              </label>
              <label className="a-field">
                <span>Email</span>
                <input name="email" type="email" required />
              </label>
              <label className="a-field">
                <span>Rol</span>
                <select name="role" defaultValue="workshop">
                  {Object.entries(ROLE_LABEL).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>
            </ActionForm>
          </Card>
          <Card title="Entrar con Google">
            <p style={{ marginBottom: 10 }}>{googleId ? <Badge tone="green">Activado</Badge> : <Badge>Sin activar</Badge>}</p>
            <details open={!googleId}>
              <summary>{googleId ? "Cambiar las claves" : "Pegar las claves de Google"}</summary>
              <ActionForm action={saveGoogleLogin} submit="Guardar claves" buttonClass="a-btn" resetOnSuccess>
                <p className="a-small a-muted">
                  Son las del cliente de Google Cloud con la dirección de vuelta <code style={{ overflowWrap: "anywhere" }}>{googleCallbackUrl()}</code>. El secreto se guarda cifrado y no vuelve a mostrarse.
                </p>
                <label className="a-field">
                  <span>ID de cliente</span>
                  <input name="id" defaultValue={googleId ?? ""} autoComplete="off" required />
                </label>
                <label className="a-field">
                  <span>Secreto del cliente</span>
                  <input name="secret" type="password" autoComplete="new-password" required />
                </label>
              </ActionForm>
            </details>
          </Card>
          <Card title="Qué puede hacer cada rol">
            {Object.entries(ROLE_HELP).map(([k, v]) => (
              <p key={k} style={{ marginBottom: 8 }}>
                <strong>{ROLE_LABEL[k as keyof typeof ROLE_LABEL]}:</strong> {v}
              </p>
            ))}
          </Card>
        </div>
      </div>
    </>
  );
}
