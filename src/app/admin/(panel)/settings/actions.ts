"use server";

import { and, count, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath, revalidateTag } from "next/cache";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { adminInvites, adminUsers, settings, type Role } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { newToken } from "@/lib/admin/crypto";
import { requirePermission } from "@/lib/admin/dal";
import { ROLE_LABEL } from "@/lib/admin/format";
import { saveGoogleKeys } from "@/lib/admin/google";
import { endAllSessions } from "@/lib/admin/session";
import { SETTINGS_TAG } from "@/lib/catalog-server";
import { sendMail } from "@/lib/mail";
import { STORE, type StoreSettings } from "@/lib/store";

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string) => Number(String(f.get(k) ?? "").replace(",", "."));

export async function saveStore(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("settings");
  const value: StoreSettings = {
    ...STORE,
    name: text(form, "name") || STORE.name,
    company: text(form, "company") || STORE.company,
    email: text(form, "email"),
    bespokeEmail: text(form, "bespokeEmail") || text(form, "email"),
    whatsapp: text(form, "whatsapp").replace(/\D/g, ""),
    instagram: text(form, "instagram"),
    facebook: text(form, "facebook"),
    tiktok: text(form, "tiktok"),
    youtube: text(form, "youtube"),
    city: { es: text(form, "city_es"), en: text(form, "city_en") },
    currency: "eur",
    shippingFee: num(form, "shippingFee"),
    returnDays: Math.round(num(form, "returnDays")),
    buildDaysMin: Math.round(num(form, "buildDaysMin")),
    buildDaysMax: Math.round(num(form, "buildDaysMax")),
    depositPercent: Math.round(num(form, "depositPercent")),
    lowStock: Math.round(num(form, "lowStock")),
    stages: text(form, "stages")
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean),
  };
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value.email)) return { error: "El email de la tienda no es válido." };
  if (!(value.shippingFee >= 0) || !(value.returnDays >= 0)) return { error: "Revisa el precio de envío y los días de devolución." };
  if (!(value.buildDaysMin >= 1) || value.buildDaysMax < value.buildDaysMin) return { error: "Los días de fabricación no cuadran (mínimo ≤ máximo)." };
  if (!(value.depositPercent >= 0 && value.depositPercent <= 100)) return { error: "La señal debe estar entre 0 y 100 %." };
  if (value.stages.length < 2) return { error: "El tablero de producción necesita al menos dos fases." };
  const db = await getDb();
  await db
    .insert(settings)
    .values({ key: "store", value, updatedBy: admin.id })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date(), updatedBy: admin.id } });
  revalidateTag(SETTINGS_TAG, { expire: 0 });
  await audit(admin.id, "settings.store");
  return { ok: "Ajustes guardados. La tienda ya muestra los nuevos datos." };
}

const ROLES: Role[] = ["owner", "workshop", "support"];

export async function invite(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("team");
  const email = text(form, "email").toLowerCase();
  const name = text(form, "name");
  const role = text(form, "role") as Role;
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !name || !ROLES.includes(role)) return { error: "Escribe nombre, email y rol." };
  const db = await getDb();
  const [exists] = await db.select({ id: adminUsers.id }).from(adminUsers).where(eq(adminUsers.email, email));
  if (exists) return { error: "Ya hay una cuenta con este email." };
  const { token, hash } = newToken();
  await db.insert(adminInvites).values({ id: hash, email, name, role, invitedBy: admin.id, expiresAt: new Date(Date.now() + 7 * 86400000) });
  const link = `${(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "")}/admin/invite/${token}`;
  const sent = await sendMail({
    to: email,
    subject: "Te han invitado al panel de Nanudi",
    text: `Hola ${name},\n\n${admin.name} te ha invitado al panel de Nanudi como ${ROLE_LABEL[role].toLowerCase()}. Crea tu cuenta aquí (el enlace caduca en 7 días):\n${link}\n\nNanudi`,
  }).catch(() => false);
  await audit(admin.id, "team.invite", { type: "invite", id: email }, { role });
  revalidatePath("/admin/settings/team");
  return { ok: sent ? `Invitación enviada a ${email}.` : `No se ha podido enviar el email. Comparte este enlace (caduca en 7 días): ${link}` };
}

async function ownersLeft(excluding: number) {
  const db = await getDb();
  const [r] = await db
    .select({ n: count() })
    .from(adminUsers)
    .where(and(eq(adminUsers.role, "owner"), isNull(adminUsers.disabledAt), ne(adminUsers.id, excluding)));
  return r?.n ?? 0;
}

export async function updateMember(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("team");
  const id = Number(form.get("id"));
  const op = text(form, "op");
  const db = await getDb();
  const [user] = await db.select().from(adminUsers).where(eq(adminUsers.id, id));
  if (!user) return { error: "Persona no encontrada." };

  if (op === "role") {
    const role = text(form, "role") as Role;
    if (!ROLES.includes(role)) return { error: "Rol no válido." };
    if (user.role === "owner" && role !== "owner" && (await ownersLeft(id)) === 0) return { error: "Tiene que quedar al menos una persona propietaria." };
    await db.update(adminUsers).set({ role }).where(eq(adminUsers.id, id));
    await audit(admin.id, "team.role", { type: "user", id }, { role });
  } else if (op === "disable") {
    if (user.role === "owner" && (await ownersLeft(id)) === 0) return { error: "Tiene que quedar al menos una persona propietaria." };
    await db.update(adminUsers).set({ disabledAt: new Date() }).where(eq(adminUsers.id, id));
    await endAllSessions(id);
    await audit(admin.id, "team.disable", { type: "user", id });
  } else if (op === "enable") {
    await db.update(adminUsers).set({ disabledAt: null }).where(eq(adminUsers.id, id));
    await audit(admin.id, "team.enable", { type: "user", id });
  } else if (op === "reset2fa") {
    if (form.get("confirm") !== "on") return { error: "Marca la casilla para confirmar." };
    await db.update(adminUsers).set({ totpEnabled: false, totpSecret: null }).where(eq(adminUsers.id, id));
    await endAllSessions(id);
    await audit(admin.id, "team.reset_2fa", { type: "user", id });
  } else return { error: "Acción desconocida." };

  revalidatePath("/admin/settings/team");
  return { ok: "Hecho." };
}

/** The shop's keys for «Continuar con Google». */
export async function saveGoogleLogin(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("team");
  const id = text(form, "id");
  const secret = text(form, "secret");
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) return { error: "El ID de cliente termina en .apps.googleusercontent.com. Revisa que lo has copiado entero." };
  if (!secret) return { error: "Pega también el secreto del cliente." };
  await saveGoogleKeys(id, secret, admin.id);
  await audit(admin.id, "team.google_keys");
  revalidatePath("/admin/settings/team");
  return { ok: "Guardado. Ahora cada persona puede conectar su cuenta de Google en Mi cuenta." };
}

export async function revokeInvite(form: FormData) {
  const admin = await requirePermission("team");
  const db = await getDb();
  await db.delete(adminInvites).where(eq(adminInvites.id, text(form, "id")));
  await audit(admin.id, "team.invite_revoked");
  revalidatePath("/admin/settings/team");
}
