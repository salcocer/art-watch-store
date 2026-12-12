import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { analyticsDaily } from "@/db/schema";
import { getCatalog } from "@/lib/catalog-server";

// Anonymous counters for Admin → Analítica: one number per day, event and
// product (or traffic source). No cookies, no IP, nothing about the visitor.

const METRICS = new Set(["visit", "view", "add_to_cart", "checkout_start"]);

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { metric?: string; key?: string } | null;
  const metric = body?.metric ?? "";
  const key = String(body?.key ?? "").toLowerCase().slice(0, 60);
  if (!METRICS.has(metric) || !/^[a-z0-9._-]*$/.test(key)) return new Response(null, { status: 204 });
  // Product events only count real products, so junk keys can't pile up rows.
  if ((metric === "view" || metric === "add_to_cart") && !(await getCatalog()).find(key)) return new Response(null, { status: 204 });
  const db = await getDb();
  const day = new Date().toISOString().slice(0, 10);
  await db
    .insert(analyticsDaily)
    .values({ day, metric: metric as "visit", key, count: 1 })
    .onConflictDoUpdate({ target: [analyticsDaily.day, analyticsDaily.metric, analyticsDaily.key], set: { count: sql`${analyticsDaily.count} + 1` } });
  return new Response(null, { status: 204 });
}
