import { defineConfig, devices } from "@playwright/test";

// End-to-end tests (tests/e2e) in a real browser. Run them with `npm run test:e2e`,
// which starts the production build on an empty database (scripts/test-server.mjs),
// or point them at another site with TEST_URL. See README.md, section 14.

const baseURL = process.env.TEST_URL;
if (!baseURL) throw new Error("TEST_URL is not set: run the end-to-end tests with `npm run test:e2e`.");

export default defineConfig({
  testDir: "tests/e2e",
  // One database for the whole run: the admin tests build on each other.
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL, locale: "es-ES", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // The shop on a phone-sized screen (the admin tests run once, on desktop).
    { name: "phone", use: { ...devices["Pixel 7"] }, testMatch: /shop\.spec\.ts/ },
  ],
});
