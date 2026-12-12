import { and, asc, desc, eq, gt, inArray, isNotNull, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import { ActionForm } from "@/components/admin/action-form";
import { Badge, Card, PageHead, Tabs, Thumb } from "@/components/admin/ui";
import { getDb } from "@/db";
import { adminUsers, materials, orderItems, orders, productMaterials, products, stockMovements, stockReservations } from "@/db/schema";
import { requirePermission } from "@/lib/admin/dal";
import { dateTime, fromNow } from "@/lib/admin/format";
import { adjustStock, linkMaterial, linkMaterialToAll, saveMaterial } from "./actions";

export const metadata: Metadata = { title: "Stock y materiales" };

const REASON = { sale: "Venta", return: "Devolución", manual: "Ajuste", damaged: "Dañado", cancel: "Cancelación", restock: "Reposición" };

export default async function StockPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requirePermission("stock");
  const { tab = "products" } = await searchParams;
  const db = await getDb();

  return (
    <>
      <PageHead title="Stock y materiales" sub="Piezas disponibles, piezas apartadas en pagos abiertos y materiales del taller." />
      <Tabs
        current={tab}
        tabs={[
          { key: "products", label: "Productos", href: "/admin/stock?tab=products" },
          { key: "materials", label: "Materiales", href: "/admin/stock?tab=materials" },
          { key: "history", label: "Movimientos", href: "/admin/stock?tab=history" },
        ]}
      />
      {tab === "materials" ? <Materials db={db} /> : tab === "history" ? <History db={db} /> : <Products db={db} />}
    </>
  );
}

type DB = Awaited<ReturnType<typeof getDb>>;

async function Products({ db }: { db: DB }) {
  const [rows, holds] = await Promise.all([
    db.select().from(products).where(isNotNull(products.stock)).orderBy(asc(products.stock), asc(products.name)),
    db
      .select({ slug: stockReservations.productSlug, n: sql<number>`sum(${stockReservations.quantity})::int` })
      .from(stockReservations)
      .where(and(eq(stockReservations.status, "held"), gt(stockReservations.expiresAt, fromNow())))
      .groupBy(stockReservations.productSlug),
  ]);
  const madeToOrder = await db.select({ slug: products.slug, name: products.name }).from(products).where(sql`${products.stock} is null`).orderBy(asc(products.name));
  return (
    <div className="a-stack">
      <div className="a-table-wrap">
        <table className="a-table">
          <thead>
            <tr>
              <th>Producto</th>
              <th className="num">Stock</th>
              <th className="num">Apartado</th>
              <th className="num">Disponible</th>
              <th>Ajustar</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => {
              const held = holds.find((h) => h.slug === p.slug)?.n ?? 0;
              const free = (p.stock ?? 0) - held;
              return (
                <tr key={p.id}>
                  <td>
                    <Link href={`/admin/products/${p.slug}`} className="a-row-link" style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <Thumb src={p.photos[0]?.url} />
                      {p.name}
                    </Link>
                    {p.edition && (
                      <span className="a-small a-muted">
                        Edición {p.editionsSold}/{p.edition}
                      </span>
                    )}
                  </td>
                  <td className="num">{p.stock}</td>
                  <td className="num">{held ? <Badge tone="amber">{held}</Badge> : "—"}</td>
                  <td className="num">{free <= 0 ? <Badge tone="red">0</Badge> : free}</td>
                  <td>
                    <ActionForm action={adjustStock} className="a-actions" buttonClass="a-btn a-btn-sm" submit="OK">
                      <input type="hidden" name="slug" value={p.slug} />
                      <select name="mode" defaultValue="add" style={{ width: "auto" }}>
                        <option value="add">Sumar / restar</option>
                        <option value="set">Fijar en</option>
                        <option value="made-to-order">Pasar a por encargo</option>
                      </select>
                      <input name="amount" type="number" defaultValue={1} style={{ width: 70 }} aria-label="Cantidad" />
                      <select name="reason" defaultValue="manual" style={{ width: "auto" }}>
                        <option value="manual">Ajuste</option>
                        <option value="restock">Reposición</option>
                        <option value="damaged">Dañado</option>
                      </select>
                      <input name="note" placeholder="Nota" style={{ width: 120 }} />
                    </ActionForm>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Card title="Por encargo (sin límite de stock)">
        <p className="a-small">{madeToOrder.map((p) => p.name).join(", ")}</p>
        <p className="a-small a-muted" style={{ marginTop: 6 }}>
          Para limitar uno, ponle un número de stock en su ficha.
        </p>
      </Card>
    </div>
  );
}

async function Materials({ db }: { db: DB }) {
  const [list, links, prods, open] = await Promise.all([
    db.select().from(materials).orderBy(asc(materials.name)),
    db.select().from(productMaterials),
    db.select({ slug: products.slug, name: products.name }).from(products).orderBy(asc(products.name)),
    // Watches still to make: their parts are already deducted, so this shows what's committed.
    db
      .select({ slug: orderItems.productSlug, qty: sql<number>`sum(${orderItems.quantity})::int` })
      .from(orderItems)
      .innerJoin(orders, eq(orders.id, orderItems.orderId))
      .where(inArray(orders.status, ["paid", "in_production"]))
      .groupBy(orderItems.productSlug),
  ]);
  return (
    <div className="a-grid a-grid-side">
      <div className="a-stack">
        {list.length === 0 && <p className="a-note a-note-info">Añade los materiales que usas (relojes base, correas, cajas) para que se descuenten al vender y avisen cuando quedan pocos.</p>}
        {list.map((m) => {
          const used = links.filter((l) => l.materialId === m.id);
          const committed = used.reduce((n, l) => n + l.quantity * (open.find((o) => o.slug === l.productSlug)?.qty ?? 0), 0);
          return (
            <Card key={m.id} title={m.name} action={m.stock <= m.lowThreshold ? <Badge tone={m.stock <= 0 ? "red" : "amber"}>Quedan pocos</Badge> : undefined}>
              <ActionForm action={saveMaterial} className="a-actions" buttonClass="a-btn a-btn-sm" submit="Guardar">
                <input type="hidden" name="id" value={m.id} />
                <input name="name" defaultValue={m.name} style={{ width: 200 }} aria-label="Nombre" />
                <label className="a-small">
                  Stock <input name="stock" type="number" defaultValue={m.stock} style={{ width: 80 }} />
                </label>
                <input name="unit" defaultValue={m.unit} style={{ width: 60 }} aria-label="Unidad" />
                <label className="a-small">
                  Aviso ≤ <input name="low" type="number" defaultValue={m.lowThreshold} style={{ width: 70 }} />
                </label>
              </ActionForm>
              <p className="a-small a-muted" style={{ margin: "8px 0" }}>
                Se usa en {used.length} productos. {committed > 0 && `${committed} ${m.unit} van a pedidos aún en el taller.`}
              </p>
              <details>
                <summary className="a-small">Productos que lo usan</summary>
                <ActionForm action={linkMaterial} className="a-actions" buttonClass="a-btn a-btn-sm" submit="Guardar">
                  <input type="hidden" name="material" value={m.id} />
                  <select name="slug" style={{ width: "auto" }}>
                    {prods.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                        {used.some((u) => u.productSlug === p.slug) ? " ✓" : ""}
                      </option>
                    ))}
                  </select>
                  <input name="quantity" type="number" min={0} defaultValue={1} style={{ width: 70 }} aria-label="Cantidad por producto (0 = quitar)" />
                </ActionForm>
                <ActionForm action={linkMaterialToAll} className="a-actions" buttonClass="a-btn a-btn-sm" submit="Vincular">
                  <input type="hidden" name="material" value={m.id} />
                  <select name="base" style={{ width: "auto" }}>
                    <option value="leather">Todos los de base de piel</option>
                    <option value="steel">Todos los de base de acero</option>
                    <option value="*">Todos los relojes</option>
                  </select>
                </ActionForm>
              </details>
            </Card>
          );
        })}
      </div>
      <Card title="Nuevo material">
        <ActionForm action={saveMaterial} submit="Añadir" resetOnSuccess>
          <input name="name" placeholder="p. ej. Reloj base de piel" required />
          <div className="a-form-row">
            <input name="stock" type="number" placeholder="Stock" />
            <input name="unit" placeholder="ud." />
            <input name="low" type="number" placeholder="Aviso ≤" />
          </div>
        </ActionForm>
      </Card>
    </div>
  );
}

async function History({ db }: { db: DB }) {
  const rows = await db
    .select({ m: stockMovements, who: adminUsers.name, name: products.name })
    .from(stockMovements)
    .leftJoin(adminUsers, eq(adminUsers.id, stockMovements.actorId))
    .leftJoin(products, eq(products.slug, stockMovements.productSlug))
    .orderBy(desc(stockMovements.createdAt))
    .limit(200);
  return (
    <div className="a-table-wrap">
      <table className="a-table">
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Producto</th>
            <th>Motivo</th>
            <th className="num">Cambio</th>
            <th>Pedido</th>
            <th>Quién</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ m, who, name }) => (
            <tr key={m.id}>
              <td>{dateTime(m.createdAt)}</td>
              <td>{name ?? m.productSlug}</td>
              <td>
                {REASON[m.reason]}
                {m.note && <span className="a-muted a-small"> · {m.note}</span>}
              </td>
              <td className="num">{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
              <td>{m.orderId ? <Link href={`/admin/orders/${m.orderId}`}>#{1000 + m.orderId}</Link> : "—"}</td>
              <td>{who ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
