import { desc, isNotNull } from "drizzle-orm";
import type { Metadata } from "next";
import { Badge, Card, PageHead } from "@/components/admin/ui";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb, usingEmbeddedDb } from "@/db";
import { webhookEvents } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { ago, dateTime } from "@/lib/admin/format";
import { lastWebhook } from "@/lib/admin/metrics";
import { mailConfigured } from "@/lib/mail";
import { getStripe } from "@/lib/stripe";
import { SettingsTabs } from "../tabs";

export const metadata: Metadata = { title: "Sistema" };

type Check = { label: string; ok: boolean | null; detail: React.ReactNode };

export default async function SystemPage() {
  await requirePermission("settings");
  const stripe = getStripe();
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  const live = key.startsWith("sk_live") || key.startsWith("rk_live");
  let account: string | null = null;
  let registrations: number | null = null;
  if (stripe) {
    const [acct, regs] = await Promise.all([
      stripe.accounts.retrieveCurrent().catch(() => null),
      stripe.tax.registrations.list({ status: "active", limit: 20 }).catch(() => null),
    ]);
    account = acct ? `${acct.settings?.dashboard?.display_name ?? acct.id} (${acct.id})` : null;
    registrations = regs ? regs.data.length : null;
  }
  const hook = await lastWebhook();
  const db = await getDb();
  const failures = await db.select().from(webhookEvents).where(isNotNull(webhookEvents.error)).orderBy(desc(webhookEvents.receivedAt)).limit(10);
  const embedded = usingEmbeddedDb();
  const cf: Partial<CloudflareEnv> = await getCloudflareContext({ async: true }).then((c) => c.env, () => ({}));
  const prod = process.env.NODE_ENV === "production";

  const checks: Check[] = [
    { label: "Stripe", ok: Boolean(stripe && account), detail: stripe ? (account ? <>{live ? <Badge tone="green">Modo real</Badge> : <Badge tone="amber">Modo pruebas</Badge>} {account}</> : "La clave no funciona.") : "Falta STRIPE_SECRET_KEY." },
    { label: "Clave restringida", ok: key.startsWith("rk_") || !live ? true : false, detail: key.startsWith("rk_") ? "Se usa una clave restringida (rk_)." : live ? "En modo real, usa una clave restringida (rk_live_) en vez de la secreta." : "En pruebas vale la clave secreta." },
    { label: "Clave pública del pago", ok: Boolean(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY), detail: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ? "Configurada." : "Falta NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: el formulario de pago no carga." },
    { label: "Registros de IVA", ok: registrations === null ? null : registrations > 0, detail: registrations === null ? "No se ha podido consultar." : registrations > 0 ? `${registrations} registro(s) activo(s) en este modo.` : "Ninguno: Stripe cobra 0 € de IVA en este modo." },
    {
      label: "Avisos de Stripe (webhook)",
      ok: Boolean(process.env.STRIPE_WEBHOOK_SECRET) && hook.failed === 0,
      detail: !process.env.STRIPE_WEBHOOK_SECRET ? "Falta STRIPE_WEBHOOK_SECRET: los pedidos no se guardan." : hook.last ? `Último aviso procesado ${ago(hook.last.processedAt)} (${hook.last.type}). ${hook.failed ? `${hook.failed} con error.` : ""}` : "Configurado; todavía no ha llegado ningún aviso.",
    },
    { label: "Base de datos", ok: !(prod && embedded), detail: embedded ? (prod ? "En producción hace falta Postgres (binding HYPERDRIVE)." : "Base de datos local de desarrollo (.data/).") : "Postgres (Hyperdrive). Comprueba en tu proveedor que hay copias de seguridad diarias." },
    {
      label: "Fotos",
      ok: Boolean(cf.UPLOADS && cf.IMAGES),
      detail: !cf.UPLOADS || !cf.IMAGES ? "Faltan los bindings UPLOADS (R2) o IMAGES: las fotos no se pueden subir." : cf.UPLOADS_PUBLIC_URL ? `R2, públicas en ${cf.UPLOADS_PUBLIC_URL}.` : "R2, servidas por la web en /files/ (en producción, configura UPLOADS_PUBLIC_URL).",
    },
    { label: "Email", ok: mailConfigured(), detail: mailConfigured() ? `Resend, desde ${process.env.CONTACT_FROM || "el remitente de pruebas de Resend"}.` : "Falta RESEND_API_KEY: no se envían emails a clientes ni al equipo." },
    { label: "Tarea diaria", ok: Boolean(process.env.CRON_SECRET), detail: process.env.CRON_SECRET ? "Configurada (avisos de retrasos, stock y umbral de la UE)." : "Falta CRON_SECRET." },
    { label: "Dirección de la web", ok: Boolean(process.env.NEXT_PUBLIC_SITE_URL), detail: process.env.NEXT_PUBLIC_SITE_URL || "Falta NEXT_PUBLIC_SITE_URL: los enlaces de los emails no funcionarán." },
  ];

  return (
    <>
      <PageHead title="Ajustes" sub="Si algo deja de funcionar (pedidos que no llegan, emails que no salen), empieza por aquí." />
      <SettingsTabs current="system" />
      <div className="a-stack">
        <div className="a-table-wrap">
          <table className="a-table">
            <tbody>
              {checks.map((c) => (
                <tr key={c.label}>
                  <td style={{ width: 40 }}>{c.ok === null ? "–" : c.ok ? "✅" : "⚠️"}</td>
                  <td>
                    <strong>{c.label}</strong>
                  </td>
                  <td className="a-wrap">{c.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {failures.length > 0 && (
          <Card title="Avisos de Stripe con error">
            <table className="a-table">
              <tbody>
                {failures.map((f) => (
                  <tr key={f.id}>
                    <td>{dateTime(f.receivedAt)}</td>
                    <td>{f.type}</td>
                    <td className="a-wrap">{f.error}</td>
                    <td>{f.processedAt ? <Badge tone="green">Reintentado con éxito</Badge> : <Badge tone="red">Pendiente</Badge>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="a-small a-muted" style={{ marginTop: 8 }}>
              Stripe reintenta los avisos fallidos durante 3 días. En el Dashboard de Stripe → Desarrolladores → Webhooks puedes reenviarlos a mano.
            </p>
          </Card>
        )}
      </div>
    </>
  );
}
