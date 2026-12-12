"use server";

import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import type { ActionResult } from "@/components/admin/action-form";
import { getDb } from "@/db";
import { commissionMessages, commissions, messages, orders, subscribers } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { requirePermission } from "@/lib/admin/dal";

/**
 * Right to erasure: removes personal data but keeps what tax law requires
 * (order amounts, VAT and country stay, without name, email, phone or address).
 */
export async function eraseCustomer(_: ActionResult, form: FormData): Promise<ActionResult> {
  const admin = await requirePermission("customers");
  const email = String(form.get("email") ?? "").toLowerCase();
  if (form.get("confirm") !== email) return { error: "Escribe el email exacto para confirmar." };
  const anon = `borrado-${createHash("sha256").update(email).digest("hex").slice(0, 10)}@anonimo.invalid`;
  const db = await getDb();
  const own = await db.select().from(orders).where(eq(orders.email, email));
  for (const o of own) {
    await db
      .update(orders)
      .set({ email: anon, name: null, phone: null, giftNote: null, notes: null, shippingAddress: o.country ? { country: o.country } : null, updatedAt: new Date() })
      .where(eq(orders.id, o.id));
  }
  await db.delete(messages).where(eq(messages.email, email));
  await db.delete(subscribers).where(eq(subscribers.email, email));
  const cs = await db.select().from(commissions).where(eq(commissions.email, email));
  for (const c of cs) {
    await db.update(commissions).set({ email: anon, name: "—", phone: null, brief: "[borrado]", referenceImages: [], notes: null }).where(eq(commissions.id, c.id));
    await db.delete(commissionMessages).where(eq(commissionMessages.commissionId, c.id));
  }
  await audit(admin.id, "customer.erase", { type: "customer", id: anon }, { orders: own.length, commissions: cs.length });
  redirect("/admin/customers?erased=1");
}
