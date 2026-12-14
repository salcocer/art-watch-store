import { asc, eq, inArray } from "drizzle-orm";
import type { Metadata } from "next";
import { PageHead } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminUsers, orderItems, orders, products } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { daysLeft, orderNumber } from "@/lib/admin/format";
import { getStoreSettings } from "@/lib/catalog-server";
import { Board, type Job } from "./board";

export const metadata: Metadata = { title: "Producción" };

export default async function ProductionPage() {
  await requirePermission("production");
  const db = await getDb();
  const store = await getStoreSettings();
  const list = await db
    .select({ o: orders, assignee: adminUsers.name })
    .from(orders)
    .leftJoin(adminUsers, eq(adminUsers.id, orders.assigneeId))
    .where(inArray(orders.status, ["paid", "in_production", "ready"]))
    .orderBy(asc(orders.dueAt));
  const items = list.length
    ? await db
        .select({ orderId: orderItems.orderId, name: orderItems.name, qty: orderItems.quantity, kind: products.kind, photos: products.photos })
        .from(orderItems)
        .leftJoin(products, eq(products.slug, orderItems.productSlug))
        // A subquery rather than the list of ids: there can be more than D1's 100 values per statement.
        .where(inArray(orderItems.orderId, db.select({ id: orders.id }).from(orders).where(inArray(orders.status, ["paid", "in_production", "ready"]))))
    : [];

  const columns = [...store.stages.map((s) => ({ key: s, label: s })), { key: "__ready", label: "Listo para enviar" }];
  const jobs: Job[] = list.map(({ o, assignee }) => {
    const its = items.filter((i) => i.orderId === o.id);
    const watch = its.find((i) => i.kind === "watch") ?? its[0];
    return {
      id: o.id,
      number: orderNumber(o.id),
      column: o.status === "ready" ? "__ready" : o.productionStage && store.stages.includes(o.productionStage) ? o.productionStage : store.stages[0]!,
      customer: o.name ?? o.email ?? "",
      items: its.map((i) => `${i.qty} × ${i.name}`).join(", "),
      photo: o.finishedPhoto ?? watch?.photos?.[0]?.url ?? null,
      daysLeft: o.status === "ready" ? null : daysLeft(o.dueAt),
      gift: Boolean(o.giftNote),
      commission: o.kind === "commission",
      assignee,
    };
  });

  return (
    <>
      <PageHead title="Producción" sub="Arrastra cada pedido a la fase en la que está. Rojo = fuera de plazo, ámbar = vence en 2 días o menos. Las fases se cambian en Ajustes." />
      <Board columns={columns} jobs={jobs} />
    </>
  );
}
