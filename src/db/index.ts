import "server-only";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";

// Where the data lives:
// - On Cloudflare Workers (production and `npm run preview`): Postgres through the
//   HYPERDRIVE binding, with a new client for every request. Workers don't allow a
//   connection opened during one request to be used by another.
// - Elsewhere (`npm run dev`, scripts): DATABASE_URL if set, otherwise an embedded
//   Postgres (PGlite) in .data/pglite, created and migrated on first use.

export type DB = PostgresJsDatabase<typeof schema>;

const MIGRATIONS = path.join(process.cwd(), "drizzle");

const onWorkers = typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

/* ───────────── Cloudflare Workers ───────────── */

// Keyed by the request's ExecutionContext, so each request gets (and reuses) its own client.
const perRequest = new WeakMap<object, Promise<DB>>();
// The seed only fills empty tables; checking once per Worker instance is enough.
let seeded = false;

async function connectWorker(): Promise<DB> {
  const { env } = getCloudflareContext();
  if (!env.HYPERDRIVE) throw new Error("The HYPERDRIVE binding is missing: see wrangler.jsonc and CLOUDFLARE_DEPLOY.md, Part A.");
  const { default: postgres } = await import("postgres");
  // Hyperdrive pools the real connections; it needs prepared statements on.
  const client = postgres(env.HYPERDRIVE.connectionString, { max: 5, fetch_types: false, prepare: true });
  const db = drizzlePostgres(client, { schema, casing: "snake_case" });
  if (!seeded) {
    const { seed } = await import("./seed");
    await seed(db);
    seeded = true;
  }
  return db;
}

/* ───────────── Node.js (development) ───────────── */

type Holder = { db?: Promise<DB> };
const holder = globalThis as typeof globalThis & { __nanudiDb?: Holder };
const state = (holder.__nanudiDb ??= {});

async function connectNode(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url) {
    const { default: postgres } = await import("postgres");
    const client = postgres(url, { max: 5, prepare: false });
    return drizzlePostgres(client, { schema, casing: "snake_case" });
  }
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const { migrate } = await import("drizzle-orm/pglite/migrator");
  // PGLITE_DIR points it elsewhere (an empty database for a test, say).
  const dir = process.env.PGLITE_DIR || path.join(process.cwd(), ".data", "pglite");
  mkdirSync(dir, { recursive: true });
  const client = new PGlite(dir);
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: MIGRATIONS });
  // Both drivers expose the same query API.
  return db as unknown as DB;
}

/** The database, connected (and seeded, and in development migrated) on first use. */
export function getDb(): Promise<DB> {
  if (onWorkers) {
    const { ctx } = getCloudflareContext();
    let db = perRequest.get(ctx);
    if (!db) {
      db = connectWorker();
      perRequest.set(ctx, db);
      db.catch(() => perRequest.delete(ctx));
    }
    return db;
  }
  state.db ??= connectNode().then(async (db) => {
    const { seed } = await import("./seed");
    await seed(db);
    return db;
  });
  state.db.catch(() => (state.db = undefined));
  return state.db;
}

export function usingEmbeddedDb() {
  return !onWorkers && !process.env.DATABASE_URL;
}

export { schema };
