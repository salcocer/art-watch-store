import { count } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "Primera configuración" };

// Only reachable while the store has no admin accounts.
export default async function SetupPage() {
  const db = await getDb();
  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(adminUsers);
  if (n > 0) redirect("/admin/login");
  return (
    <main className="a-auth">
      <div className="a-card">
        <h1>Crea la cuenta de propietario</h1>
        <p>Es la primera vez que se abre el panel. Esta cuenta podrá invitar al resto del equipo.</p>
        <SetupForm />
      </div>
    </main>
  );
}
