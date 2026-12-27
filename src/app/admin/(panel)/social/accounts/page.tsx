import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, Empty, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { can, requirePermission } from "@/lib/admin/dal";
import { appsInfo, connectedAccounts, pendingAccounts } from "@/lib/admin/direct";
import type { Connector } from "@/lib/admin/networks";
import { callbackUrl, CONNECTORS } from "@/lib/admin/social-oauth";
import { networkLabel } from "@/lib/social";
import { connectBuffer, connectChosen, disconnect, saveNetworkKeys } from "../actions";

export const metadata: Metadata = { title: "Cuentas de redes" };

const out = (href: string, label: string) => (
  <a href={href} target="_blank" rel="noreferrer">
    {label}
  </a>
);

/** Meta's ids. Also keeps out an email filled in by the browser. */
const NUMERIC = { inputMode: "numeric", pattern: "[0-9]+", title: "Solo números" } as const;

/** Where each network gives its keys, and what to fill in there. */
const SETUP: Record<Connector, { id: string; secret: string; steps: React.ReactNode[] }> = {
  "instagram-login": {
    id: "Identificador de la app de Instagram",
    secret: "Clave secreta de la app de Instagram",
    steps: [
      <>En {out("https://developers.facebook.com/apps", "Meta for Developers")}, abre tu app y entra en «Use cases», «Customize», «API setup with Instagram login». Si no aparece, añade a la app el caso de uso de Instagram («Administrar mensajes y contenido en Instagram»).</>,
      <>En «Set up Instagram business login», pega la dirección de vuelta de abajo y copia de ahí las dos claves de la app de Instagram: son distintas de las de la app de Meta.</>,
      <>En «Roles de la app», añade cada cuenta como «Instagram Tester», también las de otras personas. Tienen que ser de empresa o de creador, y su dueño acepta la invitación en instagram.com, desde el navegador.</>,
      <>Luego, cada «Conectar Instagram» pide el usuario y la contraseña de una cuenta de Instagram: púlsalo una vez por cuenta.</>,
    ],
  },
  instagram: {
    id: "ID de la app de Meta",
    secret: "Clave secreta de la app de Meta",
    steps: [
      <>En {out("https://developers.facebook.com/apps", "Meta for Developers")}, abre tu app y entra en «Use cases», «Customize», «API setup with Unified login». Si no aparece, a la app le falta un portfolio comercial. Es solo un registro para obtener las claves: no se publica en ninguna tienda.</>,
      <>Crea una configuración con token de usuario del sistema, sin caducidad, y la cuenta de Instagram como recurso obligatorio. Deja los permisos instagram_basic, instagram_manage_messages e instagram_content_publish.</>,
      <>Pega ahí la dirección de vuelta de abajo y copia el ID de configuración.</>,
      <>El ID y la clave secreta de la app están en «App settings», «Basic».</>,
      <>Añade cada cuenta como «Instagram Tester», también las de otras personas. Tienen que ser de empresa o de creador, y su dueño acepta la invitación en instagram.com, desde el navegador.</>,
    ],
  },
  facebook: {
    id: "Identificador de la app",
    secret: "Clave secreta de la app",
    steps: [
      <>En la misma app de Meta, añade el caso de uso para administrar páginas, con los permisos pages_show_list, pages_read_engagement y pages_manage_posts, y pega la dirección de vuelta de abajo en el inicio de sesión con Facebook.</>,
      <>Copia las claves en «Configuración de la app», «Básica», y pon ahí la política de privacidad: https://nanudi.es/policies/privacy-policy</>,
      <>Quien conecte una página necesita un rol en la app (administrador, desarrollador o tester).</>,
      <>Pon la app en modo activo («Live»). En modo desarrollo, lo publicado puede verlo solo quien tenga un rol.</>,
    ],
  },
  tiktok: {
    id: "Client key",
    secret: "Client secret",
    steps: [
      <>En {out("https://developers.tiktok.com/apps", "TikTok for Developers")}, crea una app y, dentro, un «Sandbox»: así no hace falta que TikTok la apruebe.</>,
      <>Añade los productos Login Kit (con la dirección de vuelta de abajo) y Content Posting API, con el permiso video.upload.</>,
      <>Verifica el dominio nanudi.es en «URL properties»: TikTok descarga los vídeos de ahí.</>,
      <>En el Sandbox, añade cada cuenta de TikTok como «target user» (hasta 10) y copia las claves del Sandbox.</>,
    ],
  },
};

export default async function AccountsPage({ searchParams }: { searchParams: Promise<{ connected?: string; error?: string; choose?: string }> }) {
  const admin = await requirePermission("marketing");
  const { connected, error, choose } = await searchParams;
  const db = await getDb();
  const [accounts, apps, pending] = await Promise.all([connectedAccounts(db), appsInfo(db), choose ? pendingAccounts(db, admin.id) : null]);
  const owner = can(admin.role, "settings");

  return (
    <>
      <PageHead title="Cuentas" sub={<Link href="/admin/social">← Calendario</Link>} />
      <div className="a-stack">
        {connected && <Notice tone="ok">Conectado: {connected}.</Notice>}
        {error && <Notice tone="error">{error}</Notice>}
        {choose && !pending && <Notice tone="error">La conexión ha caducado. Vuelve a pulsar «Conectar».</Notice>}
        {pending && (
          <Card title={`¿Qué cuentas de ${networkLabel(pending.network)} conectas?`}>
            <ActionForm action={connectChosen} submit="Conectar las marcadas">
              {pending.found.map((a) => (
                <label className="a-check" key={a.externalId}>
                  <input type="checkbox" name="account" value={a.externalId} /> {a.name}
                </label>
              ))}
            </ActionForm>
          </Card>
        )}
        <Card title="Cuentas conectadas">
          <div className="a-stack">
            {accounts.length === 0 ? (
              <Empty>Todavía no hay ninguna.</Empty>
            ) : (
              <table className="a-table">
                <tbody>
                  {accounts.map((a) => (
                    <tr key={a.id}>
                      <td>{networkLabel(a.network)}</td>
                      <td>
                        <strong>{a.name}</strong>
                        {a.error && <div className="a-small a-note-error">{a.error}</div>}
                      </td>
                      <td>{a.error ? <Badge tone="red">Volver a conectar</Badge> : <Badge tone="green">Conectada</Badge>}</td>
                      <td>
                        <form action={disconnect}>
                          <input type="hidden" name="id" value={a.id} />
                          <button className="a-btn a-btn-sm">Desconectar</button>
                        </form>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="a-actions">
              {CONNECTORS.map((c) =>
                apps[c.key] ? (
                  // Not a <Link>: it leaves the site, and mustn't be loaded in advance.
                  <a key={c.key} className="a-btn a-btn-primary" href={`/api/admin/social/connect/${c.key}`}>
                    Conectar {c.label}
                  </a>
                ) : (
                  <button key={c.key} className="a-btn" disabled title="Faltan sus claves (abajo)">
                    Conectar {c.label}
                  </button>
                ),
              )}
            </div>
            <p className="a-small a-muted">
              Puedes conectar todas las que quieras: pulsa «Conectar» una vez por cuenta. «Conectar Instagram» entra con el usuario de Instagram; «Instagram con Facebook», con quien administra la cuenta en Facebook. Para la cuenta de otra persona, que inicie sesión ella. En Instagram y Facebook se publica solo; en TikTok el vídeo llega a la app como borrador y su dueño pulsa «Publicar», salvo que se conecte por Buffer (abajo), que lo publica solo.
            </p>
          </div>
        </Card>
        {owner && (
          <Card title="TikTok por Buffer">
            <div className="a-stack">
              <p className="a-muted">
                Buffer puede publicar en TikTok sin que nadie pulse nada. Conecta el TikTok en {out("https://publish.buffer.com/settings/channels", "Buffer")}, crea una clave en su apartado {out("https://publish.buffer.com/settings/api", "API")} y pégala aquí. Se guarda cifrada y no vuelve a mostrarse. Instagram y Facebook no pasan por Buffer.
              </p>
              <ActionForm action={connectBuffer} submit="Conectar TikTok por Buffer">
                <label className="a-field">
                  <span>Clave de la API de Buffer</span>
                  <input type="password" name="key" autoComplete="new-password" required />
                </label>
              </ActionForm>
            </div>
          </Card>
        )}
        {owner && (
          <Card title="Claves de cada red">
            <div className="a-stack">
              <p className="a-muted">Se consiguen una sola vez. Se guardan cifradas y la secreta no vuelve a mostrarse.</p>
              {CONNECTORS.map((n) => {
                const setup = SETUP[n.key];
                return (
                  <details key={n.key}>
                    <summary>
                      <strong>{n.label}</strong> {apps[n.key] ? <Badge tone="green">Guardadas</Badge> : <Badge>Faltan</Badge>}
                    </summary>
                    <div className="a-stack">
                      <ol>
                        {setup.steps.map((step, i) => (
                          <li key={i}>{step}</li>
                        ))}
                      </ol>
                      <label className="a-field">
                        <span>Dirección de vuelta (redirect URI)</span>
                        <input readOnly value={callbackUrl(n.key)} />
                      </label>
                      <ActionForm action={saveNetworkKeys} submit="Guardar">
                        <input type="hidden" name="network" value={n.key} />
                        <label className="a-field">
                          <span>{setup.id}</span>
                          <input name="id" defaultValue={apps[n.key]?.id} autoComplete="off" {...(n.key === "tiktok" ? {} : NUMERIC)} required />
                        </label>
                        <label className="a-field">
                          <span>{setup.secret}</span>
                          <input type="password" name="secret" autoComplete="new-password" placeholder={apps[n.key] ? "Sin cambios" : undefined} />
                        </label>
                        {n.key === "instagram" && (
                          <label className="a-field">
                            <span>ID de configuración (config_id)</span>
                            <input name="configId" defaultValue={apps.instagram?.configId} autoComplete="off" {...NUMERIC} required />
                          </label>
                        )}
                        {n.key === "facebook" && (
                          <label className="a-field">
                            <span>Identificador de configuración (solo si Meta te da «Inicio de sesión con Facebook para empresas»)</span>
                            <input name="configId" defaultValue={apps.facebook?.configId} autoComplete="off" {...NUMERIC} />
                          </label>
                        )}
                      </ActionForm>
                    </div>
                  </details>
                );
              })}
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
