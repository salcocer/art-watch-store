import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { readSession } from "@/lib/admin/session";
import { pendingTwoFactor } from "@/lib/admin/two-factor";
import { ConfirmForm } from "./confirm-form";

export const metadata: Metadata = { title: "Verificación en dos pasos" };

// Everyone sets up an authenticator app before entering the panel.
export default async function TwoFactorPage() {
  const session = await readSession();
  if (!session) redirect("/admin/login");
  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, session.userId));
  if (!user || user.disabledAt) redirect("/admin/login");
  if (user.totpEnabled) redirect(session.stage === "full" ? "/admin" : "/admin/login");
  const { secret, qr } = await pendingTwoFactor(user);

  return (
    <main className="a-auth">
      <div className="a-card">
        <h1>Activa la verificación en dos pasos</h1>
        <p>Escanea el código con una app de autenticación (Google Authenticator, Microsoft Authenticator, 1Password…). Te pedirá un código cada vez que entres.</p>
        <div className="a-qr">
          {/* eslint-disable-next-line @next/next/no-img-element -- data URL generated on the server */}
          <img src={qr} alt="Código QR para la app de autenticación" />
          <span className="a-small a-muted">¿No puedes escanearlo? Escribe esta clave:</span>
          <code>{secret.match(/.{1,4}/g)?.join(" ")}</code>
        </div>
        <ConfirmForm />
      </div>
    </main>
  );
}
