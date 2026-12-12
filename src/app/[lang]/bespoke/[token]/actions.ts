"use server";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { commissionMessages, commissions, commissionSketches } from "@/db/schema";
import { notify } from "@/lib/admin/notify";
import { commissionUrl, findByToken, startCommissionPayment } from "@/lib/commissions";

const t = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

// The customer's actions on their private commission page. The token in the
// link is the only key, so every action looks the commission up by it.

export async function pay(form: FormData) {
  const token = t(form, "token");
  const c = await findByToken(token);
  if (!c?.quote) redirect("/");
  const kind = t(form, "kind") === "balance" ? "balance" : "deposit";
  if (kind === "deposit" && c.depositPaidAt) redirect(commissionUrl(token, c.locale));
  if (kind === "balance" && (c.balancePaidAt || c.status !== "sketch_approved")) redirect(commissionUrl(token, c.locale));
  const url = await startCommissionPayment(c, kind, commissionUrl(token, c.locale));
  redirect(url ?? commissionUrl(token, c.locale));
}

export async function decideSketch(form: FormData) {
  const token = t(form, "token");
  const c = await findByToken(token);
  if (!c) return;
  const sketchId = Number(t(form, "sketch"));
  const approve = t(form, "decision") === "approve";
  const feedback = t(form, "feedback").slice(0, 2000);
  const db = await getDb();
  const [s] = await db
    .select()
    .from(commissionSketches)
    .where(and(eq(commissionSketches.id, sketchId), eq(commissionSketches.commissionId, c.id)));
  if (!s || s.status !== "sent") return;
  await db.update(commissionSketches).set({ status: approve ? "approved" : "changes", feedback: feedback || null, decidedAt: new Date() }).where(eq(commissionSketches.id, s.id));
  await db.update(commissions).set({ status: approve ? "sketch_approved" : "deposit_paid", updatedAt: new Date() }).where(eq(commissions.id, c.id));
  await db.insert(commissionMessages).values({ commissionId: c.id, from: "customer", body: approve ? `Boceto aprobado.${feedback ? ` ${feedback}` : ""}` : `Pide cambios: ${feedback}` });
  await notify("commission", approve ? `Boceto aprobado: encargo #${c.id}` : `Cambios en el boceto: encargo #${c.id}`, feedback || undefined, `/admin/commissions/${c.id}`);
  revalidatePath(`/${c.locale}/bespoke/${token}`);
}

export async function sendMessage(form: FormData) {
  const token = t(form, "token");
  const c = await findByToken(token);
  const body = t(form, "body").slice(0, 4000);
  if (!c || !body) return;
  const db = await getDb();
  await db.insert(commissionMessages).values({ commissionId: c.id, from: "customer", body });
  await db.update(commissions).set({ updatedAt: new Date() }).where(eq(commissions.id, c.id));
  await notify("commission", `Mensaje en el encargo #${c.id}`, body.slice(0, 300), `/admin/commissions/${c.id}`);
  revalidatePath(`/${c.locale}/bespoke/${token}`);
}
