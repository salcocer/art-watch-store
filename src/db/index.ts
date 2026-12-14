import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle, type DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "./schema";

// The shop's data lives in Cloudflare D1 (SQLite), behind the DB binding in
// wrangler.jsonc. On Cloudflare that's the real database; under `npm run dev`
// and `npm run preview`, a local copy in .wrangler/ (migrations: `npm run db:migrate`).
//
// D1 has no interactive transactions: code that must change several rows at
// once uses db.batch() (atomic) or a single conditional statement instead.

/** Drizzle over D1; `$client` is the D1 binding itself, for the few statements Drizzle can't batch. */
export type DB = DrizzleD1Database<typeof schema> & { $client: D1Database };

// The seed only fills empty tables; checking once per Worker instance is enough.
let seeded = false;

/** The database (seeded with the starter content on first use). */
export async function getDb(): Promise<DB> {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.DB) throw new Error("The DB binding (D1) is missing: see wrangler.jsonc.");
  const db = drizzle(env.DB, { schema, casing: "snake_case" });
  if (!seeded) {
    const { seed } = await import("./seed");
    await seed(db);
    seeded = true;
  }
  return db;
}

export { schema };
