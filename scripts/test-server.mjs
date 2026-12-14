// Runs the smoke and end-to-end tests (docs/testing.md) against a running site.
//
//   node scripts/test-server.mjs "<command>" ["<command>" ...]
//
// With TEST_URL set, the commands run against that site: a Cloudflare preview
// (`npm run preview`), a staging deploy... Without it, this starts the production
// build (`npm run build` first) on a free port with an empty database, runs the
// commands one after another, and stops it. Postgres is used when DATABASE_URL is
// set (it must be an empty database); otherwise a throwaway embedded one.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import nextEnv from "@next/env";

const commands = process.argv.slice(2);
if (!commands.length) {
  console.error('Usage: node scripts/test-server.mjs "<command>" ...');
  process.exit(1);
}

// The same .env files `next start` reads, so the tests know which keys the server has.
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
  if (!existsSync(".next/BUILD_ID")) throw new Error("No production build: run `npm run build` first.");
  const port = await freePort();
  const env = { ...process.env, PORT: String(port) };
  if (!process.env.DATABASE_URL) {
    dataDir = mkdtempSync(path.join(tmpdir(), "nanudi-test-db-"));
    env.PGLITE_DIR = dataDir;
  }
  log = "";
  server = spawn(path.join("node_modules", ".bin", "next"), ["start", "-p", String(port)], { env, stdio: ["ignore", "pipe", "pipe"] });
  server.stdout.on("data", (d) => (log += d));
  server.stderr.on("data", (d) => (log += d));
  server.on("exit", (code) => {
    if (code) console.error(`\nThe app stopped (exit ${code}). Its log:\n${log}`);
  });
  // localhost, not 127.0.0.1: `next start` builds request.url with "localhost", and the
  // admin upload routes compare it with the browser's Origin.
  const base = `http://localhost:${port}`;
  try {
    await waitFor(`${base}/robots.txt`, 90);
  } catch (error) {
    console.error(log);
    throw error;
  }
  console.log(`Testing the production build at ${base} (${dataDir ? "empty embedded database" : "DATABASE_URL"})`);
  return base;
}

function stopServer() {
  server?.kill("SIGTERM");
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
      // The app's own errors usually explain a failing test.
      if (log) console.error(`\nThe app's log (last 150 lines):\n${log.split("\n").slice(-150).join("\n")}`);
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
