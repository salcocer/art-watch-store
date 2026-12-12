import "server-only";
import { getDb } from "@/db";
import { auditLog } from "@/db/schema";

/** Records who did what, for Settings → Activity. */
export async function audit(actorId: number | null, action: string, target?: { type: string; id: string | number }, details?: Record<string, unknown>) {
  const db = await getDb();
  await db.insert(auditLog).values({
    actorId,
    action,
    targetType: target?.type ?? null,
    targetId: target ? String(target.id) : null,
    details: details ?? null,
  });
}
