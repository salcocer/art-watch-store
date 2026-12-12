import { count } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { getAdmin } from "@/lib/admin/dal";
import { readSession } from "@/lib/admin/session";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await getAdmin()) redirect("/admin");
  const db = await getDb();
  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(adminUsers);
  if (n === 0) redirect("/admin/setup");
  const session = await readSession();

  return (
    <main className="a-auth">
      <div className="a-card">
        <h1>Nanudi Admin</h1>
        <p>Entra con tu cuenta del equipo.</p>
        <LoginForm startAtCode={session?.stage === "password"} />
      </div>
    </main>
  );
}
