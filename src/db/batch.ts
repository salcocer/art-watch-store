import type { BatchItem } from "drizzle-orm/batch";
import type { InferInsertModel } from "drizzle-orm";
import type { SQLiteTable } from "drizzle-orm/sqlite-core";
import type { DB } from "./index";

/** Runs statements as one D1 batch: one round trip, and all or nothing. */
export async function runBatch<T extends BatchItem<"sqlite">>(db: DB, statements: T[]) {
  if (!statements.length) return [];
  return db.batch(statements as [T, ...T[]]);
}

/**
 * Inserts rows one statement each, in one batch: D1 allows at most 100 bound
 * values per statement, so a multi-row insert of wide rows would fail. Rows
 * that clash with an existing one (unique key) are skipped.
 */
export function insertEach<T extends SQLiteTable>(db: DB, table: T, rows: InferInsertModel<T>[]) {
  return runBatch(
    db,
    rows.map((row) => db.insert(table).values(row as never).onConflictDoNothing()),
  );
}

/** Splits a list for `inArray`, which sends one bound value per item (D1's limit is 100 per statement). */
export function chunk<T>(items: T[], size = 80): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
