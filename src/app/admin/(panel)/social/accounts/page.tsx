import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, Notice, PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { can, requirePermission } from "@/lib/admin/dal";
import { bufferAccount, QUEUE_LIMIT } from "@/lib/admin/social";
import { NETWORKS } from "@/lib/social";
import { connectBuffer, disconnectBuffer } from "../actions";

export const metadata: Metadata = { title: "Cuentas de redes" };

export default async function AccountsPage() {
  const admin = await requirePermission("marketing");
  const account = await bufferAccount(await getDb());
  const owner = can(admin.role, "settings");

  return (
    <>
      <PageHead title="Cuentas" sub={<Link href="/admin/social">← Calendario</Link>} />
      <div className="a-stack">
        <Card title="Redes conectadas">
          <table className="a-table">
            <tbody>
              {NETWORKS.map((n) => {
                const channel = account?.channels.find((c) => c.service === n.key);
                return (
                  <tr key={n.key}>
                    <td>
                      <strong>{n.label}</strong>
                    </td>
                    <td>{channel?.name ?? ""}</td>
                    <td>{channel ? <Badge tone="green">Conectada</Badge> : <Badge>Sin conectar</Badge>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
        <Card title="Buffer">
          <div className="a-stack">
            <p className="a-muted">
              Buffer es quien publica en las tres redes. Su plan gratuito admite {QUEUE_LIMIT} publicaciones en cola por red: el calendario de aquí no tiene límite y va enviando las siguientes.
            </p>
            <ol>
              <li>
                Crea la cuenta de Nanudi en{" "}
                <a href="https://buffer.com" target="_blank" rel="noreferrer">
                  buffer.com
                </a>{" "}
                y conecta ahí Instagram (cuenta de empresa o creador), la página de Facebook y TikTok.
              </li>
              <li>En Buffer, entra en los ajustes, apartado «API», y crea una clave.</li>
              <li>Pégala aquí. Se guarda cifrada y no vuelve a mostrarse.</li>
            </ol>
            {owner ? (
              <>
                <ActionForm action={connectBuffer} submit={account ? "Volver a conectar" : "Conectar"}>
                  <label className="a-field">
                    <span>Clave de la API de Buffer</span>
                    <input type="password" name="key" autoComplete="off" />
                  </label>
                </ActionForm>
                {account && <ActionForm action={disconnectBuffer} submit="Desconectar" buttonClass="a-btn a-btn-danger" />}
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
