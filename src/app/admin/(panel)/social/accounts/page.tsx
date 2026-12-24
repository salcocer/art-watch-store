import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, Empty, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import type { SocialNetwork } from "@/db/schema";
import { can, requirePermission } from "@/lib/admin/dal";
import { appsInfo, connectedAccounts, pendingAccounts } from "@/lib/admin/direct";
import { bufferAccount, QUEUE_LIMIT } from "@/lib/admin/social";
import { callbackUrl } from "@/lib/admin/social-oauth";
import { networkLabel, NETWORKS } from "@/lib/social";
import { connectBuffer, connectChosen, disconnect, disconnectBuffer, leaveBuffer, saveNetworkKeys } from "../actions";

export const metadata: Metadata = { title: "Cuentas de redes" };

const out = (href: string, label: string) => (
  <a href={href} target="_blank" rel="noreferrer">
    {label}
  </a>
);

/** Meta's ids. Also keeps out an email filled in by the browser. */
const NUMERIC = { inputMode: "numeric", pattern: "[0-9]+", title: "Solo números" } as const;

/** Where each network gives its keys, and what to fill in there. */
const SETUP: Record<SocialNetwork, { id: string; secret: string; steps: React.ReactNode[] }> = {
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
  const [buffer, accounts, apps, pending] = await Promise.all([bufferAccount(db), connectedAccounts(db), appsInfo(db), choose ? pendingAccounts(db, admin.id) : null]);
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
            {accounts.length === 0 && !buffer?.channels.length ? (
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
                  {buffer?.channels.map((c) => (
                    <tr key={c.id}>
                      <td>{networkLabel(c.service)}</td>
                      <td>
                        <strong>{c.name}</strong>
                      </td>
                      <td>
                        <Badge tone="navy">Por Buffer</Badge>
                      </td>
                      <td />
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            <div className="a-actions">
              {NETWORKS.map((n) =>
                apps[n.key] ? (
                  // Not a <Link>: it leaves the site, and mustn't be loaded in advance.
                  <a key={n.key} className="a-btn a-btn-primary" href={`/api/admin/social/connect/${n.key}`}>
                    Conectar {n.label}
                  </a>
                ) : (
                  <button key={n.key} className="a-btn" disabled title="Faltan sus claves (abajo)">
                    Conectar {n.label}
                  </button>
                ),
              )}
            </div>
            <p className="a-small a-muted">
              Puedes conectar todas las que quieras. Para la cuenta de otra persona, que inicie sesión ella al pulsar «Conectar». En Instagram y Facebook se publica solo; en TikTok el vídeo llega a la app como borrador y su dueño pulsa «Publicar».
            </p>
          </div>
        </Card>
        {owner && (
          <Card title="Claves de cada red">
            <div className="a-stack">
              <p className="a-muted">Se consiguen una sola vez. Se guardan cifradas y la secreta no vuelve a mostrarse.</p>
              {NETWORKS.map((n) => {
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
        <Card title="Buffer">
          <div className="a-stack">
            <p className="a-muted">
              Opcional: publica en las cuentas conectadas en buffer.com. Su plan gratuito admite {QUEUE_LIMIT} publicaciones en cola por red; el calendario de aquí va enviando las siguientes. La clave se crea en los ajustes de Buffer, apartado «API».
            </p>
            {owner ? (
              <>
                <ActionForm action={connectBuffer} submit={buffer ? "Volver a conectar" : "Conectar"}>
                  <label className="a-field">
                    <span>Clave de la API de Buffer</span>
                    <input type="password" name="key" autoComplete="off" />
                  </label>
                </ActionForm>
                {buffer && accounts.length > 0 && <ActionForm action={leaveBuffer} submit="Pasar lo programado a mis cuentas" />}
                {buffer && <ActionForm action={disconnectBuffer} submit="Desconectar" buttonClass="a-btn a-btn-danger" />}
              </>
            ) : (
              <Notice tone="info">Solo una cuenta de propietario puede conectar Buffer.</Notice>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
