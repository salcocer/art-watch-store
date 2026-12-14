"use server";

import { timingSafeEqual } from "node:crypto";
import { and, count, eq, gt, isNull } from "drizzle-orm";
import { headers } from "next/headers";
import { clientAddress } from "@/lib/http";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { adminInvites, adminUsers, loginAttempts } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { decrypt, hashPassword, sha256, verifyPassword, verifyTotp } from "@/lib/admin/crypto";
import { createSession, endSession, readSession } from "@/lib/admin/session";

export type AuthState = { error?: string; step?: "code" } | undefined;

const MIN_PASSWORD = 12;
const WINDOW_MS = 15 * 60 * 1000;

async function clientIp() {
  return clientAddress(await headers());
}

/** Too many failed attempts for this email or from this address in the last 15 minutes. */
async function rateLimited(email: string, ip: string | null) {
  const db = await getDb();
  const since = new Date(Date.now() - WINDOW_MS);
  const [byEmail] = await db
    .select({ n: count() })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.email, email), eq(loginAttempts.ok, false), gt(loginAttempts.createdAt, since)));
  if ((byEmail?.n ?? 0) >= 5) return true;
  if (!ip) return false;
  const [byIp] = await db
    .select({ n: count() })
    .from(loginAttempts)
    .where(and(eq(loginAttempts.ip, ip), eq(loginAttempts.ok, false), gt(loginAttempts.createdAt, since)));
  return (byIp?.n ?? 0) >= 20;
}

async function record(email: string, ip: string | null, ok: boolean) {
  const db = await getDb();
  await db.insert(loginAttempts).values({ email, ip, ok });
}

/** Step 1: email and password. */
export async function login(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const ip = await clientIp();
  if (await rateLimited(email, ip)) return { error: "Demasiados intentos. Espera 15 minutos y vuelve a probar." };

  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.email, email));
  const ok = Boolean(user && !user.disabledAt && (await verifyPassword(password, user.passwordHash)));
  await record(email, ip, ok);
  if (!user || !ok) return { error: "Email o contraseña incorrectos." };

  await createSession(user.id, "password");
  if (!user.totpEnabled) redirect("/admin/2fa");
  return { step: "code" };
}

/** Step 2: the authenticator code. */
export async function verifyCode(_: AuthState, form: FormData): Promise<AuthState> {
  const session = await readSession();
  if (!session || session.stage !== "password") return { error: "La sesión ha caducado. Vuelve a introducir tu contraseña." };
  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, session.userId));
  if (!user?.totpSecret || !user.totpEnabled || user.disabledAt) return { error: "Tu cuenta no tiene la verificación en dos pasos activa." };

  const ip = await clientIp();
  if (await rateLimited(user.email, ip)) return { error: "Demasiados intentos. Espera 15 minutos y vuelve a probar.", step: "code" };
  const ok = verifyTotp(decrypt(user.totpSecret), String(form.get("code") ?? ""));
  await record(user.email, ip, ok);
  if (!ok) return { error: "Código incorrecto. Usa el código que muestra ahora tu app.", step: "code" };

  await endSession();
  await createSession(user.id, "full");
  await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));
  await audit(user.id, "auth.login");
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

function checkPassword(password: string, confirm: string): string | undefined {
  if (password.length < MIN_PASSWORD) return `La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`;
  if (password !== confirm) return "Las contraseñas no coinciden.";
}

/** Creates the first owner account. Needs ADMIN_SETUP_TOKEN, and only works while there are no admins. */
export async function setupOwner(_: AuthState, form: FormData): Promise<AuthState> {
  const db = await getDb();
  const [{ n } = { n: 0 }] = await db.select({ n: count() }).from(adminUsers);
  if (n > 0) return { error: "Ya hay una cuenta de propietario. Entra con ella." };

  const expected = process.env.ADMIN_SETUP_TOKEN ?? "";
  const given = String(form.get("token") ?? "");
  const tokenOk = expected.length >= 16 && given.length === expected.length && timingSafeEqual(Buffer.from(given), Buffer.from(expected));
  if (!tokenOk) return { error: "El código de instalación no es correcto (ADMIN_SETUP_TOKEN)." };

  const name = String(form.get("name") ?? "").trim();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Escribe tu nombre y un email válido." };
  const bad = checkPassword(password, String(form.get("confirm") ?? ""));
  if (bad) return { error: bad };

  const [user] = await db
    .insert(adminUsers)
    .values({ email, name, role: "owner", passwordHash: await hashPassword(password) })
    .returning({ id: adminUsers.id });
  await audit(user!.id, "team.setup_owner");
  await createSession(user!.id, "password");
  redirect("/admin/2fa");
}

/** Accepts an invitation: the new member chooses a password, then sets up two-factor. */
export async function acceptInvite(_: AuthState, form: FormData): Promise<AuthState> {
  const token = String(form.get("token") ?? "");
  const db = await getDb();
  const [invite] = await db
    .select()
    .from(adminInvites)
    .where(and(eq(adminInvites.id, sha256(token)), isNull(adminInvites.usedAt), gt(adminInvites.expiresAt, new Date())));
  if (!invite) return { error: "Esta invitación ya se ha usado o ha caducado. Pide una nueva." };

  const password = String(form.get("password") ?? "");
  const bad = checkPassword(password, String(form.get("confirm") ?? ""));
  if (bad) return { error: bad };
  const name = String(form.get("name") ?? "").trim() || invite.name;

  const [existing] = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, invite.email));
  if (existing) return { error: "Ya existe una cuenta con este email." };

  const [user] = await db
    .insert(adminUsers)
    .values({ email: invite.email, name, role: invite.role, passwordHash: await hashPassword(password) })
    .returning({ id: adminUsers.id });
  await db.update(adminInvites).set({ usedAt: new Date() }).where(eq(adminInvites.id, invite.id));
  await audit(user!.id, "team.invite_accepted", { type: "user", id: user!.id });
  await createSession(user!.id, "password");
  redirect("/admin/2fa");
}

/** Confirms the authenticator app by checking its first code, then signs in. */
export async function confirmTwoFactor(_: AuthState, form: FormData): Promise<AuthState> {
  const session = await readSession();
  if (!session) return { error: "La sesión ha caducado. Vuelve a entrar." };
  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, session.userId));
  if (!user?.totpSecret) return { error: "Vuelve a cargar la página para generar el código QR." };
  // Only for an app that isn't confirmed yet: a password alone can't replace a working one.
  if (user.totpEnabled) return { error: "La verificación en dos pasos ya está activa." };

  if (!verifyTotp(decrypt(user.totpSecret), String(form.get("code") ?? ""))) {
    return { error: "Código incorrecto. Comprueba que la hora de tu teléfono es automática." };
  }
  await db.update(adminUsers).set({ totpEnabled: true, lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));
  await audit(user.id, "auth.2fa_enabled");
  await endSession();
  await createSession(user.id, "full");
  redirect("/admin");
}
