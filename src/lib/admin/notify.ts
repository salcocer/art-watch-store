import "server-only";
import { isNull } from "drizzle-orm";
import { getDb } from "@/db";
import { insertEach } from "@/db/batch";
import { adminUsers, notifications } from "@/db/schema";
import { can, type Permission } from "./dal";
import { sendMail } from "../mail";

export type NotifyType = "order" | "commission" | "message" | "alert";

// Who should hear about each kind of event.
const AUDIENCE: Record<NotifyType, Permission> = {
  order: "orders",
  commission: "commissions",
  message: "inbox",
  alert: "settings",
};

/**
 * Tells the team about something: a notification in the panel for everyone
 * whose role covers it, and an email to those who chose that type.
 */
export async function notify(type: NotifyType, title: string, body?: string, link?: string) {
  const db = await getDb();
  const team = (await db.select().from(adminUsers).where(isNull(adminUsers.disabledAt))).filter((u) => can(u.role, AUDIENCE[type]));
  if (!team.length) return;
  await insertEach(db, notifications, team.map((u) => ({ userId: u.id, type, title, body: body ?? null, link: link ?? null })));
  const emails = team.filter((u) => u.notify.includes(type)).map((u) => u.email);
  if (emails.length) {
    const site = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    await sendMail({ to: emails, subject: `[Nanudi] ${title}`, text: [body, link ? `${site}${link}` : ""].filter(Boolean).join("\n\n") }).catch((e) =>
      console.error("notification email failed", e),
    );
  }
}
