import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { DB } from "@/db";
import * as schema from "@/db/schema";

export const MIGRATIONS = path.join(process.cwd(), "drizzle");

/** An empty in-memory Postgres with migrations applied up to (and including) `upTo` entries, or all of them. */
export async function testDb(upTo?: number) {
  const client = new PGlite();
  const db = drizzle(client, { schema, casing: "snake_case" });
  await migrate(db, { migrationsFolder: upTo === undefined ? MIGRATIONS : partialMigrations(upTo) });
  // Both drivers expose the same query API (as in src/db/index.ts).
  return { client, db: db as unknown as DB };
}

/** Applies the remaining migrations to a database made with testDb(upTo). */
export async function migrateRest(db: DB) {
  await migrate(db as never, { migrationsFolder: MIGRATIONS });
}

/** A copy of drizzle/ whose journal stops after the first `count` migrations. */
function partialMigrations(count: number) {
  const dir = mkdtempSync(path.join(tmpdir(), "nanudi-migrations-"));
  cpSync(MIGRATIONS, dir, { recursive: true });
  const journalPath = path.join(dir, "meta", "_journal.json");
  const journal = JSON.parse(readFileSync(journalPath, "utf8"));
  journal.entries = journal.entries.slice(0, count);
  writeFileSync(journalPath, JSON.stringify(journal));
  return dir;
}
