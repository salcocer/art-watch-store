import { count } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { getAdmin } from "@/lib/admin/dal";
import { googleClientId } from "@/lib/admin/google";
import { readSession } from "@/lib/admin/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

const GOOGLE_ERROR: Record<string, string> = {
  off: "La entrada con Google todavía no está configurada. Usa tu contraseña.",
  unknown: "Esa cuenta de Google no está conectada a nadie del equipo. Entra con tu contraseña y conéctala en Mi cuenta.",
  cancelled: "No se ha dado permiso en Google. Vuelve a intentarlo o usa tu contraseña.",
  expired: "La entrada con Google ha caducado. Vuelve a intentarlo.",
  failed: "Google no ha podido confirmar la cuenta. Vuelve a intentarlo o usa tu contraseña.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ google?: string }> }) {
  if (await getAdmin()) redirect("/admin");
  const db = await getDb();
  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(adminUsers);
  if (n === 0) redirect("/admin/setup");
  const session = await readSession();
  const { google } = await searchParams;

  return (
    <main className="a-auth">
      <div className="a-card">
        <h1>Nanudi Admin</h1>
        <p>Entra con tu cuenta del equipo.</p>
        <LoginForm startAtCode={session?.stage === "password"} google={(await googleClientId()) !== null} googleError={google ? GOOGLE_ERROR[google] : undefined} />
      </div>
    </main>
  );
}
