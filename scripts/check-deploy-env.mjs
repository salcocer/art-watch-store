// Runs before `npm run deploy` / `npm run upload`. OpenNext copies the project's
// .env files into the Worker it builds (local secrets, localhost addresses, the
// `stripe listen` webhook secret...), so a deploy must be built without them.
// Deploy from Workers Builds (GitHub), or from a clean checkout of the branch.
import { readdirSync } from "node:fs";

const found = readdirSync(".").filter((f) => /^\.env(\..+)?$/.test(f) && f !== ".env.example");
if (found.length) {
  console.error(
    `Not deploying: ${found.join(", ")} would be built into the live site.\n` +
      "Deploy by pushing to GitHub (Workers Builds), or from a clean checkout:\n" +
      "  git worktree add --detach ../nanudi-deploy HEAD && cd ../nanudi-deploy && npm ci && npm run deploy\n" +
      "with NEXT_PUBLIC_SITE_URL and NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY set in the shell (CLOUDFLARE_DEPLOY.md, D2).",
  );
  process.exit(1);
}
