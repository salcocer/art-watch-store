import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

// With DATABASE_URL set (production: Neon, Supabase or any Postgres), the store
// uses that. Without it, local development uses an embedded Postgres (PGlite)
// stored in .data/pglite, created and migrated on first use.

export type DB = PostgresJsDatabase<typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

type Holder = { db?: Promise<DB> };
const holder = globalThis as typeof globalThis & { __nanudiDb?: Holder };
const state = (holder.__nanudiDb ??= {});

async function connect(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    // Serverless functions keep few connections; use the provider's pooled URL.
    const client = postgres(url, { max: 5, prepare: false });
    return drizzlePostgres(client, { schema, casing: "snake_case" });
  }
  // The embedded database is for this computer only: on Vercel its files would
  // be lost (or can't be written at all), so say clearly what's missing.
  if (process.env.VERCEL) throw new Error("DATABASE_URL is not set. Add it in Vercel → Settings → Environment Variables and redeploy.");
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  // PGLITE_DIR lets the test runner (scripts/test-server.mjs) start from an empty database.
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  // Both drivers expose the same query API.
  return db as unknown as DB;
}

/** The database, connected (and in development, migrated and seeded) on first use. */
export function getDb(): Promise<DB> {
  state.db ??= connect().then(async (db) => {
    const { seed } = await import("./seed");
    await seed(db);
    return db;
  });
  state.db.catch(() => (state.db = undefined));
  return state.db;
}

export function usingEmbeddedDb() {
  return !process.env.DATABASE_URL;
}

export { schema };
