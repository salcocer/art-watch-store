import { and, count, eq, inArray, isNull } from "drizzle-orm";
import Link from "next/link";
import { AdminNav, type NavGroup } from "@/components/admin/nav";
import { getDb } from "@/db";
import { commissions, messages, notifications, orders } from "@/db/schema";
import { can, requireAdmin } from "@/lib/admin/dal";
import { ROLE_LABEL } from "@/lib/admin/format";
import { logout } from "../(auth)/actions";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const db = await getDb();
  const n = async (q: Promise<{ n: number }[]>) => (await q)[0]?.n ?? 0;
  const [toMake, newCommissions, unread, alerts] = await Promise.all([
    n(db.select({ n: count() }).from(orders).where(eq(orders.status, "paid"))),
    n(db.select({ n: count() }).from(commissions).where(inArray(commissions.status, ["new"]))),
    n(db.select({ n: count() }).from(messages).where(and(eq(messages.status, "new"), eq(messages.spam, false)))),
    n(db.select({ n: count() }).from(notifications).where(and(eq(notifications.userId, admin.id), isNull(notifications.readAt)))),
  ]);

  const r = admin.role;
  const groups: NavGroup[] = [
    { links: [{ href: "/admin", label: "Inicio" }, { href: "/admin/notifications", label: "Notificaciones", count: alerts }] },
    {
      label: "Ventas",
      links: [
        can(r, "orders") && { href: "/admin/orders", label: "Pedidos", count: toMake },
        can(r, "production") && { href: "/admin/production", label: "Producción" },
        can(r, "commissions") && { href: "/admin/commissions", label: "Encargos", count: newCommissions },
        can(r, "orders") && { href: "/admin/returns", label: "Devoluciones" },
        can(r, "customers") && { href: "/admin/customers", label: "Clientes" },
      ].filter(Boolean) as NavGroup["links"],
    },
    {
      label: "Catálogo",
      links: [
        (can(r, "products") || can(r, "products.photos")) && { href: "/admin/products", label: "Productos" },
        can(r, "products") && { href: "/admin/collections", label: "Colecciones" },
        can(r, "stock") && { href: "/admin/stock", label: "Stock y materiales" },
      ].filter(Boolean) as NavGroup["links"],
    },
    {
      label: "Clientes",
      links: [
        can(r, "inbox") && { href: "/admin/inbox", label: "Mensajes", count: unread },
        can(r, "marketing") && { href: "/admin/marketing", label: "Marketing" },
        can(r, "marketing") && { href: "/admin/social", label: "Redes" },
        can(r, "content") && { href: "/admin/content", label: "Contenido" },
      ].filter(Boolean) as NavGroup["links"],
    },
    {
      label: "Negocio",
      links: [
        can(r, "finance") && { href: "/admin/finance", label: "Finanzas e IVA" },
        can(r, "analytics") && { href: "/admin/analytics", label: "Analítica" },
        can(r, "settings") && { href: "/admin/settings", label: "Ajustes" },
      ].filter(Boolean) as NavGroup["links"],
    },
  ].filter((g) => g.links.length);

  const live = process.env.STRIPE_SECRET_KEY?.startsWith("sk_live") || process.env.STRIPE_SECRET_KEY?.startsWith("rk_live");

  return (
    <div className="a-shell">
      <aside className="a-side">
        <Link href="/admin" className="a-brand">
          NANUDI <small>ADMIN</small>
        </Link>
        <AdminNav groups={groups} />
        <div className="a-side-foot">
          <span>
            <span className={`a-mode ${live ? "a-mode-live" : "a-mode-test"}`}>{live ? "Stripe: real" : "Stripe: pruebas"}</span>
          </span>
          <Link href="/admin/account" style={{ color: "#fff" }}>
            {admin.name}
          </Link>
          <span className="a-small">{ROLE_LABEL[admin.role]}</span>
          <Link href="/" style={{ color: "#cfd8e3" }} className="a-small">
            Ver tienda ↗
          </Link>
          <form action={logout}>
            <button className="a-btn-link" style={{ color: "#cfd8e3" }}>
              Cerrar sesión
            </button>
          </form>
        </div>
      </aside>
      <main className="a-main">{children}</main>
    </div>
  );
}
