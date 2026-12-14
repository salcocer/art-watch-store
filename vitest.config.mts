import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Two suites (see README.md, section 14):
//   unit  — `npm test`: logic and the database, no server needed.
//   smoke — `npm run test:smoke`: HTTP checks against a running site (TEST_URL).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // Server-only modules refuse to load outside React Server Components; tests are server code.
      "server-only": fileURLToPath(new URL("./tests/unit/server-only.ts", import.meta.url)),
    },
  },
  test: {
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["tests/unit/**/*.test.ts"], environment: "node", testTimeout: 30_000 },
      },
      {
        extends: true,
        test: { name: "smoke", include: ["tests/smoke/**/*.test.ts"], environment: "node", testTimeout: 60_000, fileParallelism: false },
      },
    ],
  },
});
