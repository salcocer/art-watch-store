// Runs the smoke and end-to-end tests (docs/testing.md) against a running site.
//
//   node scripts/test-server.mjs "<command>" ["<command>" ...]
//
// With TEST_URL set, the commands run against that site (a staging deploy, say).
// Without it, this runs the built Worker in Cloudflare's local runtime (workerd,
// through `wrangler dev`) on a free port, runs the commands one after another, and
// stops it. It needs:
// - a built Worker: `npx opennextjs-cloudflare build` (or `npm run preview` once);
// - DATABASE_URL: an empty Postgres. The migrations are applied here, and the
//   Worker's HYPERDRIVE binding connects to it. R2, D1 and the rest start empty.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import nextEnv from "@next/env";

const commands = process.argv.slice(2);
if (!commands.length) {
  console.error('Usage: node scripts/test-server.mjs "<command>" ...');
  process.exit(1);
}

// The same .env files the build reads, so the tests know which keys the Worker has.
nextEnv.loadEnvConfig(process.cwd(), false, { info: () => {}, error: console.error });

// Settings the tests need, unless already set. The placeholder Stripe keys let the
// webhook verify signatures without a Stripe account; checkout then fails at
// Stripe, which the tests expect (tests/smoke/helpers.ts → stripeMode).
const defaults = {
  ADMIN_SETUP_TOKEN: "test-setup-token-0123456789",
  ADMIN_SECRET: "test-admin-secret-0123456789abcdefghij",
  CRON_SECRET: "test-cron-secret",
  STRIPE_SECRET_KEY: "sk_test_placeholder",
  STRIPE_WEBHOOK_SECRET: "whsec_test_placeholder",
};
for (const [key, value] of Object.entries(defaults)) process.env[key] ||= value;

let server;
let dataDir;
let log = "";

function run(command, env) {
  return new Promise((resolve) => {
    // node_modules/.bin on the PATH, as under `npm run`.
    const PATH = [path.resolve("node_modules", ".bin"), env.PATH].join(path.delimiter);
    const child = spawn(command, { shell: true, stdio: "inherit", env: { ...env, PATH } });
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = createServer().listen(0, "127.0.0.1", () => {
      const { port } = probe.address();
      probe.close(() => resolve(port));
    });
    probe.on("error", reject);
  });
}

async function waitFor(url, seconds) {
  for (let i = 0; i < seconds * 4; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`The app didn't answer at ${url} within ${seconds}s`);
}

async function startServer() {
  if (!existsSync(".open-next/worker.js")) throw new Error("No Worker build: run `npx opennextjs-cloudflare build` first.");
  const database = process.env.DATABASE_URL;
  if (!database) throw new Error("Set DATABASE_URL to an empty Postgres database (docs/testing.md).");
  if (await run("node scripts/db-migrate.mjs", process.env)) throw new Error("The migrations failed.");

  const port = await freePort();
  // Throwaway local state for R2, D1 and the Durable Object.
  dataDir = mkdtempSync(path.join(tmpdir(), "nanudi-test-state-"));
  // The cache-tag table (as `opennextjs-cloudflare populateCache` creates it before a deploy).
  const tags = "CREATE TABLE IF NOT EXISTS revalidations (tag TEXT NOT NULL, revalidatedAt INTEGER NOT NULL, stale INTEGER, expire INTEGER default NULL, UNIQUE(tag) ON CONFLICT REPLACE);";
  if (await run(`wrangler d1 execute NEXT_TAG_CACHE_D1 --local --persist-to "${dataDir}" --command "${tags}"`, process.env)) throw new Error("Couldn't create the D1 cache table.");
  const vars = ["ADMIN_SETUP_TOKEN", "ADMIN_SECRET", "CRON_SECRET", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"].flatMap((k) => ["--var", `${k}:${process.env[k]}`]);
  const args = ["dev", "--port", String(port), "--ip", "localhost", "--persist-to", dataDir, "--show-interactive-dev-session=false", ...vars];
  const env = { ...process.env, CLOUDFLARE_HYPERDRIVE_LOCAL_CONNECTION_STRING_HYPERDRIVE: database };
  log = "";
  server = spawn(path.join("node_modules", ".bin", "wrangler"), args, { env, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  server.on("exit", (code) => {
    if (code) console.error(`\nThe Worker stopped (exit ${code}). Its log:\n${log}`);
  });
  const base = `http://localhost:${port}`;
  try {
    await waitFor(`${base}/robots.txt`, 120);
  } catch (error) {
    console.error(log);
    throw error;
  }
  console.log(`Testing the Worker (Cloudflare's local runtime) at ${base}`);
  return base;
}

function stopServer() {
  server?.kill("SIGTERM");
  // Kept for reading after a failure (CI uploads test-results/).
  if (log) {
    mkdirSync("test-results", { recursive: true });
    writeFileSync("test-results/worker.log", log);
  }
  if (dataDir) rmSync(dataDir, { recursive: true, force: true });
}
process.on("SIGINT", () => {
  stopServer();
  process.exit(130);
});

let status = 0;
try {
  const base = process.env.TEST_URL || (await startServer());
  for (const command of commands) {
    status = await run(command, { ...process.env, TEST_URL: base });
    if (status) {
      // The Worker's own errors usually explain a failing test.
      if (log) console.error(`\nThe Worker's log (last 150 lines; all of it in test-results/worker.log):\n${log.split("\n").slice(-150).join("\n")}`);
      break;
    }
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  status = 1;
} finally {
  stopServer();
}
process.exit(status);
