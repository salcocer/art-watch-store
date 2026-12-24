import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { publishDirect, renewAccounts } from "@/lib/admin/direct";
import { notify } from "@/lib/admin/notify";
import { SITE } from "@/lib/admin/social-server";
import { sendWeeklyReport } from "@/lib/admin/weekly-report";
import { jsonError } from "@/lib/http";

// Every 5 minutes (Cron Trigger → custom-worker.ts): publishes what's due on the
// accounts connected in «Redes», and sends Monday's visits report.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) return jsonError("Unauthorized", 401);
  const db = await getDb();
  const now = new Date();
  const result = await publishDirect(db, SITE);
  if (result.failed) await notify("alert", `${result.failed} publicación(es) de redes han fallado`, "Mira el motivo en Redes.", "/admin/social");
  // Once a day, and after publishing: two renewals at once would cancel each other.
  if (now.getUTCHours() === 3 && now.getUTCMinutes() < 5) await renewAccounts(db);
  const report = await sendWeeklyReport(db, now);
  return NextResponse.json({ ok: true, ...result, report });
}
