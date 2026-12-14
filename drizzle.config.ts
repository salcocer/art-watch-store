import { defineConfig } from "drizzle-kit";

// Migrations for Cloudflare D1 (SQLite). `npm run db:generate` writes them to drizzle/;
// Wrangler applies them (wrangler.jsonc → migrations_dir): `npm run db:migrate` locally,
// `npm run db:migrate:remote` for production (part of `npm run deploy`).
export default defineConfig({
  dialect: "sqlite",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  casing: "snake_case",
});
