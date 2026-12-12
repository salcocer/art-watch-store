import "server-only";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getDb } from "@/db";
import { adminSessions, adminUsers, type Role } from "@/db/schema";
import { readSession } from "./session";

// Every admin page and action calls requireAdmin() (or requirePermission()).
// The layout's check alone isn't enough: layouts don't re-run on navigation.

export type Permission =
  | "orders"
  | "orders.refund"
  | "production"
  | "stock"
  | "products"
  | "products.photos"
  | "commissions"
  | "commissions.quote"
  | "inbox"
  | "customers"
  | "marketing"
  | "finance"
  | "content"
  | "analytics"
  | "settings"
  | "team";

const PERMISSIONS: Record<Role, Permission[] | "all"> = {
  owner: "all",
  workshop: ["orders", "production", "stock", "products.photos", "commissions"],
  support: ["orders", "commissions", "commissions.quote", "inbox", "customers", "content"],
};

export function can(role: Role, permission: Permission) {
  const list = PERMISSIONS[role];
  return list === "all" || list.includes(permission);
}

export type Admin = { id: number; name: string; email: string; role: Role; totpEnabled: boolean };

/** The signed-in admin, or null. Refreshes the session's last-seen time. */
export const getAdmin = cache(async (): Promise<Admin | null> => {
  const session = await readSession();
  if (!session || session.stage !== "full") return null;
  const db = await getDb();
  const [user] = await db
    .select({ id: adminUsers.id, name: adminUsers.name, email: adminUsers.email, role: adminUsers.role, totpEnabled: adminUsers.totpEnabled, disabledAt: adminUsers.disabledAt })
    .from(adminUsers)
    .where(eq(adminUsers.id, session.userId));
  if (!user || user.disabledAt) return null;
  await db.update(adminSessions).set({ lastSeenAt: new Date() }).where(eq(adminSessions.id, session.id));
  return { id: user.id, name: user.name, email: user.email, role: user.role, totpEnabled: user.totpEnabled };
});

/** The signed-in admin; sends anyone else to the login page. */
export async function requireAdmin(): Promise<Admin> {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

/** The signed-in admin, if their role allows this; otherwise the "no access" page. */
export async function requirePermission(permission: Permission): Promise<Admin> {
  const admin = await requireAdmin();
  if (!can(admin.role, permission)) redirect("/admin/no-access");
  return admin;
}
