"use server";

import { and, eq, ne } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { adminSessions, adminUsers } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { hashPassword, sha256, verifyPassword } from "@/lib/admin/crypto";
import { requireAdmin } from "@/lib/admin/dal";
import { startGoogle } from "@/lib/admin/google";
import { SESSION_COOKIE } from "@/lib/admin/session";

async function currentSessionId() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? sha256(token) : "";
}

export async function changePassword(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, admin.id));
  if (!user || !(await verifyPassword(String(form.get("current") ?? ""), user.passwordHash))) return { error: "La contraseña actual no es correcta." };
  const next = String(form.get("password") ?? "");
  if (next.length < 12) return { error: "La nueva contraseña necesita al menos 12 caracteres." };
  if (next !== String(form.get("confirm") ?? "")) return { error: "Las contraseñas no coinciden." };
  await db.update(adminUsers).set({ passwordHash: await hashPassword(next) }).where(eq(adminUsers.id, admin.id));
  // Other devices have to sign in again.
  await db.delete(adminSessions).where(and(eq(adminSessions.userId, admin.id), ne(adminSessions.id, await currentSessionId())));
  await audit(admin.id, "auth.password_changed");
  return { ok: "Contraseña cambiada. Los demás dispositivos tendrán que volver a entrar." };
}

export async function saveNotifications(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const allowed = ["order", "commission", "message", "alert"];
  const notify = form.getAll("notify").map(String).filter((v) => allowed.includes(v));
  const db = await getDb();
  await db.update(adminUsers).set({ notify }).where(eq(adminUsers.id, admin.id));
  return { ok: "Preferencias guardadas." };
}

export async function signOutOthers() {
  const admin = await requireAdmin();
  const db = await getDb();
  await db.delete(adminSessions).where(and(eq(adminSessions.userId, admin.id), ne(adminSessions.id, await currentSessionId())));
  redirect("/admin/account");
}

/** Lets this person sign in with a Google account. Asks for the password, like any change to how they get in. */
export async function connectGoogle(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, admin.id));
  if (!user || !(await verifyPassword(String(form.get("current") ?? ""), user.passwordHash))) return { error: "La contraseña no es correcta." };
  const url = await startGoogle(admin.id);
  if (!url) return { error: "La entrada con Google todavía no está configurada." };
  redirect(url);
}

export async function disconnectGoogle() {
  const admin = await requireAdmin();
  const db = await getDb();
  await db.update(adminUsers).set({ googleSub: null, googleEmail: null }).where(eq(adminUsers.id, admin.id));
  await audit(admin.id, "auth.google_disconnected");
  redirect("/admin/account");
}

/** New phone: checks the password, then sets up the authenticator app again. */
export async function restartTwoFactor(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requireAdmin();
  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, admin.id));
  if (!user || !(await verifyPassword(String(form.get("current") ?? ""), user.passwordHash))) return { error: "La contraseña no es correcta." };
  await db.update(adminUsers).set({ totpEnabled: false, totpSecret: null }).where(eq(adminUsers.id, admin.id));
  await db.delete(adminSessions).where(and(eq(adminSessions.userId, admin.id), ne(adminSessions.id, await currentSessionId())));
  redirect("/admin/2fa");
}
