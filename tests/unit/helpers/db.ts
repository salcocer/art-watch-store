import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { drizzle } from "drizzle-orm/d1";
import { getPlatformProxy } from "wrangler";
import type { DB } from "@/db";
import * as schema from "@/db/schema";

export const MIGRATIONS = path.join(process.cwd(), "drizzle");

export function migrationFiles() {
  return readdirSync(MIGRATIONS)
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

/**
 * A fresh, empty D1 database in memory (Cloudflare's own engine, through the
 * same local bindings `npm run dev` uses), with the migrations applied.
 * Call dispose() when done.
 */
export async function testDb() {
  const proxy = await getPlatformProxy<{ DB: D1Database }>({ persist: false, remoteBindings: false });
  const d1 = proxy.env.DB;
  for (const file of migrationFiles()) {
    const statements = readFileSync(path.join(MIGRATIONS, file), "utf8")
      .split("--> statement-breakpoint")
      .map((s) => s.trim())
      .filter(Boolean);
    await d1.batch(statements.map((s) => d1.prepare(s)));
  }
  const db = drizzle(d1 as never, { schema, casing: "snake_case" }) as unknown as DB;
  return { db, d1, dispose: () => proxy.dispose() };
}
