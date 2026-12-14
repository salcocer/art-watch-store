# Deploying on Cloudflare

Nanudi runs on Cloudflare Workers, through the [OpenNext adapter](https://opennext.js.org/cloudflare) (`@opennextjs/cloudflare`). This guide replaces section 3 (Hosting) of [GO_LIVE.md](GO_LIVE.md); everything else there still applies.

## Status

| Part | What | State |
|---|---|---|
| A | Cloudflare account and resources (database, buckets, domain) | **To do** (needs the business's Cloudflare account) |
| B | Code changes | ✅ Done on `cloudflare_deploy` |
| C | Tests on Cloudflare's runtime, in CI | ✅ Done: 52 unit, 27 smoke and 15 browser tests pass in workerd with real Postgres |
| D | First deploy | **To do** (after A) |
| E | Checks on the live site | **To do** (after D) |

What's left before merging `cloudflare_deploy` into `main`: nothing in the code. Merge it when you're ready to stop deploying to Vercel; from then on `main` is the Cloudflare version.

## What changed

| Before (Vercel) | Now (Cloudflare) | Where in the code |
|---|---|---|
| Vercel Functions run the app | A Worker built with OpenNext | `wrangler.jsonc`, `open-next.config.ts`, `custom-worker.ts` |
| One Postgres connection shared by every request | A client per request, through **Hyperdrive** (prepared statements on). `npm run dev` still uses the embedded PGlite | `src/db/index.ts` |
| Vercel Blob stores uploads | **R2** (`UPLOADS` binding). Served at `/files/<key>` by the app, or at `files.nanudi.com` when `UPLOADS_PUBLIC_URL` is set | `src/lib/admin/storage.ts`, `src/lib/uploads.ts`, `src/app/files/[...key]/route.ts` |
| `sharp` resizes uploads | The **Images binding** | `src/lib/admin/storage.ts` |
| `sharp` + files on disk draw mockups | The admin's **browser** (`<canvas>`); the base photos are embedded and served to signed-in admins only | `src/lib/admin/mockup.ts`, `src/app/api/admin/mockup-base/[file]/route.ts`, `scripts/embed-mockup-photos.mjs` |
| `vercel.json` cron | A **Cron Trigger** at 07:00 UTC calling `/api/cron/daily` | `custom-worker.ts`, `wrangler.jsonc` |
| Next's cache on Vercel | R2 (pages) + D1 (tags, so admin saves reach every Worker) + a Durable Object queue | `open-next.config.ts` |
| `next/image` on Vercel | The Images binding. Uploads served at `/files/…` are shown as they are (already resized) | `src/components/media.tsx`, `next.config.ts` |
| Stripe on Node's `https` | Stripe's fetch client; webhook signatures with Web Crypto | `src/lib/stripe.ts`, `src/app/api/stripe/webhook/route.ts` |
| Visitor address from `x-forwarded-for` | From `cf-connecting-ip` (set by Cloudflare, can't be faked), for rate limits, sign-in limits and sessions | `src/lib/http.ts` |
| Ajustes → Sistema checked Vercel settings | Checks the R2, Images and Hyperdrive bindings | `src/app/admin/(panel)/settings/system/page.tsx` |

The Worker is about 2.3 MiB compressed (limit: 10 MiB on the paid plan).

## What it costs

| Service | Price | Expected for Nanudi |
|---|---|---|
| Workers Paid plan | $5/month per account: 10M requests and 30M CPU-ms included. Includes Hyperdrive, Durable Objects and D1 allowances. | $5 |
| R2 (photos and page cache) | 10 GB free, then $0.015/GB-month. No download fees. | $0 |
| Images (uploads and `next/image`) | 5,000 unique transformations a month included, then $0.50 per 1,000 | $0 at launch. Check the usage after the first month. |
| Neon Postgres | Free tier to start | $0 |
| **Total** | | **about $5/month** |

---

## Part A: Accounts and resources

Use a Cloudflare account owned by the business, and log in on your computer with `npx wrangler login` (`npx wrangler whoami` shows which account you're using).

- [ ] **A1. Workers Paid plan.** Dashboard → Workers & Pages → Plans → Workers Paid ($5/month).
- [ ] **A2. Domain on Cloudflare.** Add `nanudi.com` to the account and switch the nameservers at the registrar, or transfer the domain to Cloudflare Registrar. The photo domain (A5) and the site's domain (D3) both need it.
- [ ] **A3. Postgres database.** Create a Neon project in the EU (Frankfurt). Copy the **direct** connection string, not the pooled `-pooler` one: Hyperdrive does the pooling. Turn on backups.
- [ ] **A4. Hyperdrive**, with query caching **off** (cached reads would show stale stock and orders for up to 60 seconds):
  ```bash
  npx wrangler hyperdrive create nanudi-db --connection-string="<NEON DIRECT URL>" --caching-disabled
  ```
  Put the `id` it prints in `wrangler.jsonc`, in place of `REPLACE_WITH_HYPERDRIVE_ID`.
- [ ] **A5. R2 bucket for uploaded photos:**
  ```bash
  npx wrangler r2 bucket create nanudi-uploads --location weur
  ```
  Then in the dashboard: R2 → `nanudi-uploads` → Settings → Public access → **Custom domain** → `files.nanudi.com`. Don't use the `r2.dev` address in production: it's rate-limited.
- [ ] **A6. R2 bucket for the page cache** (private):
  ```bash
  npx wrangler r2 bucket create nanudi-next-cache --location weur
  ```
- [ ] **A7. D1 database for cache tags:**
  ```bash
  npx wrangler d1 create nanudi-next-tags
  ```
  Put the `database_id` it prints in `wrangler.jsonc`, in place of `REPLACE_WITH_D1_ID`. Commit both IDs (they aren't secrets).
- [ ] **A8. Resend.** Verify `nanudi.com` and create an API key. With the domain on Cloudflare, Resend can add its DNS records for you.

## Part B: Code changes ✅

Done; see [What changed](#what-changed). Two things to know when working on the code:

- **Next.js upgrades:** check that `@opennextjs/cloudflare` supports the new version first (its peer dependency on `next`). The adapter treats Next 16's `proxy.ts` (our language routing and admin redirect) as experimental; the smoke tests cover both.
- **Mockup base photos:** after changing a photo in `assets/mockups/`, run `node scripts/embed-mockup-photos.mjs`.

## Part C: Tests ✅

The same three suites as before, now against the Worker in Cloudflare's local runtime: [docs/testing.md](docs/testing.md). CI runs them on every push. By hand, before the first deploy:

- [ ] **The whole site locally:** a local Postgres (docs/testing.md), then `npm run preview` (port 8787). Browse, sign in to `/admin`, upload a photo, make a mockup.
- [ ] **A full test payment:** with `stripe listen --forward-to localhost:8787/api/stripe/webhook` and the test card `4242 4242 4242 4242`: the order appears in Admin → Pedidos and stock goes down; then refund it.
- [ ] **The Cron Trigger:** `npx wrangler dev --test-scheduled`, then open `http://localhost:8787/__scheduled`.

## Part D: First deploy

- [ ] **D1. Workers Builds** (deploys on every push): dashboard → Workers & Pages → Create → Import a repository → `salcocer/art-watch-store`.
  - Production branch: `main` once `cloudflare_deploy` is merged; until then, build `cloudflare_deploy` as a preview.
  - Build command: `npx opennextjs-cloudflare build` · Deploy command: `npx opennextjs-cloudflare deploy` (it also creates the D1 cache table and fills the page cache).
- [ ] **D2. Variables.** Cloudflare separates what the build needs from what the running site needs:

  | Variable | Build variables | Runtime (Settings → Variables and Secrets) |
  |---|---|---|
  | `NEXT_PUBLIC_SITE_URL` = `https://nanudi.com` | ✅ (built into the pages) | ✅ |
  | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | ✅ | ✅ |
  | `DATABASE_URL` (Neon direct URL: migrations before each deploy) | ✅ | |
  | `UPLOADS_PUBLIC_URL` = `https://files.nanudi.com` | | ✅ |
  | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (secrets) | | ✅ |
  | `ADMIN_SECRET`, `ADMIN_SETUP_TOKEN`, `CRON_SECRET` (secrets) | | ✅ |
  | `RESEND_API_KEY` (secret), `CONTACT_TO`, `CONTACT_FROM` | | ✅ |

  Secrets can also be set from the terminal: `npx wrangler secret put STRIPE_SECRET_KEY`.
- [ ] **D3. Custom domain:** Worker → Settings → Domains & Routes → add `nanudi.com`, and `www.nanudi.com` redirecting to it with a redirect rule.
- [ ] **D4. Stripe webhook:** `https://nanudi.com/api/stripe/webhook`, with the live-mode steps in GO_LIVE.md section 4.
- [ ] **D5. First account:** open `/admin`, create the owner with the setup token, set up two-factor, invite the team.

## Part E: Checks on the live site

- [ ] Everything in GO_LIVE.md section 5. **Ajustes → Sistema** shows ✅ on every row.
- [ ] Don't point the test suites at the live site: they create messages, subscribers, test orders and an owner account.
- [ ] Worker → Logs: no errors after browsing the shop and the admin panel.
- [ ] Worker → Settings → Triggers: the cron shows a successful run the next morning.
- [ ] R2 → `nanudi-uploads`: uploaded photos are there and load from `files.nanudi.com`.
- [ ] Images → Usage, after a week.

## Sources

- OpenNext for Cloudflare: [get started](https://opennext.js.org/cloudflare/get-started), [caching](https://opennext.js.org/cloudflare/caching), [custom worker](https://opennext.js.org/cloudflare/howtos/custom-worker), [databases](https://opennext.js.org/cloudflare/howtos/db), [environment variables](https://opennext.js.org/cloudflare/howtos/env-vars), [images](https://opennext.js.org/cloudflare/howtos/image), [Stripe](https://opennext.js.org/cloudflare/howtos/stripeAPI)
- Cloudflare: [Hyperdrive with Postgres.js](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/postgres-js/), [Hyperdrive query caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/), [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing), [Images binding](https://developers.cloudflare.com/images/transform-images/bindings/), [Images pricing](https://developers.cloudflare.com/images/pricing), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [node:crypto in Workers](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/)
