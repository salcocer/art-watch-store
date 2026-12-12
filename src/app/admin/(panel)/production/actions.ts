"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { getStoreSettings } from "@/lib/catalog-server";
import { orderEvent } from "@/lib/orders";

/** Moves a card on the board: to a production stage, or to "ready" (the last column). */
export async function moveCard(orderId: number, column: string) {
  const admin = await requirePermission("production");
  const store = await getStoreSettings();
  const db = await getDb();
  const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
  if (!order || !["paid", "in_production", "ready"].includes(order.status)) return { error: "Este pedido ya no está en producción." };
  if (column === "__ready") {
    await db.update(orders).set({ status: "ready", updatedAt: new Date() }).where(eq(orders.id, orderId));
    await orderEvent(orderId, "status", "Listo para enviar", admin.id);
  } else {
    if (!store.stages.includes(column)) return { error: "Fase no válida." };
    await db
      .update(orders)
      .set({ status: "in_production", productionStage: column, assigneeId: order.assigneeId ?? admin.id, updatedAt: new Date() })
      .where(eq(orders.id, orderId));
    await orderEvent(orderId, "stage", `Fase: ${column}`, admin.id);
  }
  revalidatePath("/admin/production");
  revalidatePath(`/admin/orders/${orderId}`);
  return { ok: true };
}
