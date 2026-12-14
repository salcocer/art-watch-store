"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { commissionMessages, commissions, commissionSketches, type Quote } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";
import { eur } from "@/lib/admin/format";
import { isOurUpload } from "@/lib/admin/storage";
import { depositOf, emailCustomer } from "@/lib/commissions";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

async function load(id: number) {
  const db = await getDb();
  const [c] = await db.select().from(commissions).where(eq(commissions.id, id));
  return c ?? null;
}

const refresh = (id: number) => {
  revalidatePath(`/admin/commissions/${id}`);
  revalidatePath("/admin/commissions");
};

export async function sendQuote(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("commissions.quote");
  const id = Number(t(form, "id"));
  const c = await load(id);
  if (!c) return { error: "Encargo no encontrado." };
  if (c.depositPaidAt) return { error: "La señal ya está pagada: el presupuesto no se puede cambiar." };
  const priceCents = Math.round(Number(t(form, "price").replace(",", ".")) * 100);
  const depositPercent = Math.round(Number(t(form, "deposit")));
  const buildDays = Math.round(Number(t(form, "days")));
  if (!(priceCents > 0) || !(depositPercent >= 0 && depositPercent <= 100) || !(buildDays > 0)) return { error: "Revisa el precio, la señal y los días." };
  const quote: Quote = { priceCents, depositPercent, buildDays, notes: t(form, "notes") || undefined, sentAt: new Date().toISOString() };
  const db = await getDb();
  await db.update(commissions).set({ quote, depositCents: depositOf(quote), status: "quoted", updatedAt: new Date() }).where(eq(commissions.id, id));
  const deposit = eur(depositOf(quote));
  const sent = await emailCustomer(
    c,
    { es: "Tu presupuesto", en: "Your quote" },
    {
      es: `Tu reloj a medida cuesta ${eur(priceCents)} (IVA incluido) y tarda unos ${buildDays} días laborables desde que apruebes el boceto.${quote.notes ? `\n\n${quote.notes}` : ""}\n\nPara empezar, paga la señal de ${deposit} desde tu página del encargo:`,
      en: `Your bespoke watch costs ${eur(priceCents)} (VAT included) and takes about ${buildDays} business days once you approve the sketch.${quote.notes ? `\n\n${quote.notes}` : ""}\n\nTo get started, pay the ${deposit} deposit from your commission page:`,
    },
  ).catch(() => false);
  await db.insert(commissionMessages).values({ commissionId: id, from: "shop", authorId: admin.id, body: `Presupuesto enviado: ${eur(priceCents)}, señal ${deposit}, ${buildDays} días.` });
  await audit(admin.id, "commission.quote", { type: "commission", id }, { priceCents });
  refresh(id);
  return { ok: sent ? "Presupuesto enviado al cliente." : "Presupuesto guardado. El email no se ha enviado: comparte el enlace del encargo." };
}

export async function addSketch(form: FormData) {
  const admin = await requirePermission("commissions");
  const id = Number(t(form, "id"));
  const url = t(form, "url");
  if (!isOurUpload(url)) throw new Error("Unknown file");
  const c = await load(id);
  if (!c) throw new Error("Not found");
  const db = await getDb();
  await db.insert(commissionSketches).values({ commissionId: id, url, note: t(form, "note") || null });
  await db.update(commissions).set({ status: "sketch_sent", updatedAt: new Date() }).where(eq(commissions.id, id));
  await db.insert(commissionMessages).values({ commissionId: id, from: "shop", authorId: admin.id, body: "Boceto enviado para aprobar." });
  await emailCustomer(
    c,
    { es: "Tu boceto está listo", en: "Your sketch is ready" },
    { es: "Ya tienes el boceto de tu reloj. Míralo y apruébalo, o dinos qué cambiarías:", en: "Your watch sketch is ready. Have a look and approve it, or tell us what you'd change:" },
  ).catch(() => false);
  refresh(id);
}

export async function addReference(form: FormData) {
  await requirePermission("commissions");
  const id = Number(t(form, "id"));
  const url = t(form, "url");
  if (!isOurUpload(url)) throw new Error("Unknown file");
  const c = await load(id);
  if (!c) throw new Error("Not found");
  const db = await getDb();
  await db.update(commissions).set({ referenceImages: [...c.referenceImages, url], updatedAt: new Date() }).where(eq(commissions.id, id));
  refresh(id);
}

export async function messageCustomer(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("commissions");
  const id = Number(t(form, "id"));
  const body = t(form, "body");
  if (!body) return { error: "Escribe el mensaje." };
  const c = await load(id);
  if (!c) return { error: "Encargo no encontrado." };
  const db = await getDb();
  await db.insert(commissionMessages).values({ commissionId: id, from: "shop", authorId: admin.id, body });
  const sent = await emailCustomer(c, { es: "Mensaje sobre tu encargo", en: "A message about your commission" }, { es: body, en: body }).catch(() => false);
  refresh(id);
  return { ok: sent ? "Mensaje enviado." : "Mensaje guardado (sin email: revisa Ajustes → Sistema)." };
}

export async function updateCommission(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("commissions");
  const id = Number(t(form, "id"));
  const c = await load(id);
  if (!c) return { error: "Encargo no encontrado." };
  const db = await getDb();
  const op = t(form, "op");
  if (op === "decline") {
    if (c.depositPaidAt) return { error: "Ya hay una señal pagada: reembolsa desde el pedido antes de rechazarlo." };
    await db.update(commissions).set({ status: "declined", updatedAt: new Date() }).where(eq(commissions.id, id));
    await audit(admin.id, "commission.decline", { type: "commission", id });
  } else {
    const rights = t(form, "rights") as "own_idea" | "existing_character" | "unknown";
    await db.update(commissions).set({ rights, notes: t(form, "notes") || null, updatedAt: new Date() }).where(eq(commissions.id, id));
  }
  refresh(id);
  return { ok: "Guardado." };
}
