// Applies database migrations (drizzle/) to the Postgres in DATABASE_URL.
// Runs before every production build; without DATABASE_URL it does nothing
// (local development migrates its embedded database on first use).
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("db:migrate: no DATABASE_URL, skipping");
  process.exit(0);
}
// Migrations need a direct (unpooled) connection when the provider offers one.
const client = postgres(process.env.DATABASE_URL_UNPOOLED || url, { max: 1 });
try {
  await migrate(drizzle(client), { migrationsFolder: "drizzle" });
  console.log("db:migrate: up to date");
} finally {
  await client.end();
}
