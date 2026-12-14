# Deploying on Cloudflare

Nanudi runs on Cloudflare Workers, through the [OpenNext adapter](https://opennext.js.org/cloudflare) (`@opennextjs/cloudflare`). This guide replaces section 3 (Hosting) of [GO_LIVE.md](GO_LIVE.md); everything else there still applies.

## Status

| Part | What | State |
|---|---|---|
| A | Cloudflare account and resources | ✅ Mostly done: Workers Paid, D1 (`nanudi-db`, `nanudi-next-tags`), R2 buckets. Left: the domain and `files.nanudi.com` |
| B | Code changes | ✅ Done on `cloudflare_deploy` |
| C | Tests on Cloudflare's runtime, in CI | ✅ Done: 62 unit tests on real local D1; 27 smoke and 15 browser tests against the Worker in workerd |
| D | First deploy | ✅ Live in **test mode** at https://nanudi.alealcocer08.workers.dev (deployed by hand from a clean copy). Left: automatic deploys from GitHub, the domain |
| E | Checks on the live site | **To do** (after D) |

What's left before merging `cloudflare_deploy` into `main`: nothing in the code. Merge it when you're ready to stop deploying to Vercel; from then on `main` is the Cloudflare version.

## What changed

| Before (Vercel) | Now (Cloudflare) | Where in the code |
|---|---|---|
| Vercel Functions run the app | A Worker built with OpenNext | `wrangler.jsonc`, `open-next.config.ts`, `custom-worker.ts` |
| Postgres (Neon) through a connection pool | **Cloudflare D1** (SQLite) through the `DB` binding, also for `npm run dev` (a local copy in `.wrangler/`). No transactions on D1: stock holds are single conditional statements, and paid orders are written in two atomic batches | `src/db/`, `drizzle/`, `src/lib/stripe.ts`, `src/lib/orders.ts` |
| Vercel Blob stores uploads | **R2** (`UPLOADS` binding). Served at `/files/<key>` by the app, or at `files.nanudi.com` when `UPLOADS_PUBLIC_URL` is set | `src/lib/admin/storage.ts`, `src/lib/uploads.ts`, `src/app/files/[...key]/route.ts` |
| `sharp` resizes uploads | The **Images binding** | `src/lib/admin/storage.ts` |
| `sharp` + files on disk draw mockups | The admin's **browser** (`<canvas>`); the base photos are embedded and served to signed-in admins only | `src/lib/admin/mockup.ts`, `src/app/api/admin/mockup-base/[file]/route.ts`, `scripts/embed-mockup-photos.mjs` |
| `vercel.json` cron | A **Cron Trigger** at 07:00 UTC calling `/api/cron/daily` | `custom-worker.ts`, `wrangler.jsonc` |
| Next's cache on Vercel | R2 (pages) + D1 (tags, so admin saves reach every Worker) + a Durable Object queue | `open-next.config.ts` |
| `next/image` on Vercel | The Images binding. Uploads served at `/files/…` are shown as they are (already resized) | `src/components/media.tsx`, `next.config.ts` |
| Stripe on Node's `https` | Stripe's fetch client; webhook signatures with Web Crypto | `src/lib/stripe.ts`, `src/app/api/stripe/webhook/route.ts` |
| Visitor address from `x-forwarded-for` | From `cf-connecting-ip` (set by Cloudflare, can't be faked), for rate limits, sign-in limits and sessions | `src/lib/http.ts` |
| Ajustes → Sistema checked Vercel settings | Checks the D1, R2 and Images bindings | `src/app/admin/(panel)/settings/system/page.tsx` |

The Worker is about 2.3 MiB compressed (limit: 10 MiB on the paid plan).

## What it costs

| Service | Price | Expected for Nanudi |
|---|---|---|
| Workers Paid plan | $5/month per account: 10M requests and 30M CPU-ms included. Includes D1 (5 GB, 25 billion row reads a month) and Durable Objects. | $5 |
| R2 (photos and page cache) | 10 GB free, then $0.015/GB-month. No download fees. | $0 |
| Images (uploads and `next/image`) | 5,000 unique transformations a month included, then $0.50 per 1,000 | $0 at launch. Check the usage after the first month. |
| **Total** | | **about $5/month** |

---

## Part A: Accounts and resources

On "Alealcocer08@gmail.com's Account" (`npx wrangler whoami` shows which account Wrangler uses).

- [x] **A1. Workers Paid plan.**
- [ ] **A2. Domain on Cloudflare.** Add `nanudi.com` to the account and switch the nameservers at the registrar (Squarespace Domains, formerly Google Domains). It's live on **Shopify** today and its email runs through **hostedemail.com**: before switching, check Cloudflare imported the Shopify records (`@` A and `www` CNAME) and the email ones (MX `mx.nanudi.com.cust.b.hostedemail.com`, TXT `v=spf1 include:_spf.hostedemail.com ~all`). Switching nameservers changes nothing visible; the site moves only in D3.
- [x] **A3. Database:** D1 `nanudi-db` (Western Europe), binding `DB`. Backups: D1 Time Travel keeps 30 days (`npx wrangler d1 time-travel info nanudi-db`).
- [x] **A4. R2 bucket for uploaded photos:** `nanudi-uploads` (Western Europe).
  - [ ] Once A2 is done: R2 → `nanudi-uploads` → Settings → Public access → **Custom domain** → `files.nanudi.com`, then set `UPLOADS_PUBLIC_URL=https://files.nanudi.com` (D2). Until then the site serves photos itself at `/files/…`. Don't use the `r2.dev` address in production: it's rate-limited.
- [x] **A5. R2 bucket for the page cache:** `nanudi-next-cache`.
- [x] **A6. D1 database for cache tags:** `nanudi-next-tags`.
- [ ] **A7. Email Sending.** After A2: `npx wrangler email sending enable nanudi.com` (or Email Service → Email Sending → Onboard Domain). Cloudflare adds its records on `cf-bounce.nanudi.com`; the hostedemail inbox is unaffected.

## Part B: Code changes ✅

Done; see [What changed](#what-changed). Two things to know when working on the code:

- **Next.js upgrades:** check that `@opennextjs/cloudflare` supports the new version first (its peer dependency on `next`). The adapter treats Next 16's `proxy.ts` (our language routing and admin redirect) as experimental; the smoke tests cover both.
- **Mockup base photos:** after changing a photo in `assets/mockups/`, run `node scripts/embed-mockup-photos.mjs`.

## Part C: Tests ✅

The same three suites as before, now against the Worker in Cloudflare's local runtime: [docs/testing.md](docs/testing.md). CI runs them on every push. By hand, before the first deploy:

- [ ] **The whole site locally:** `npm run db:migrate`, then `npm run preview` (port 8787). Browse, sign in to `/admin`, upload a photo, make a mockup.
- [ ] **A full test payment:** with `stripe listen --forward-to localhost:8787/api/stripe/webhook` and the test card `4242 4242 4242 4242`: the order appears in Admin → Pedidos and stock goes down; then refund it.
- [ ] **The Cron Trigger:** `npx wrangler dev --test-scheduled`, then open `http://localhost:8787/__scheduled`.

## Part D: First deploy

**Done (2026-12-14):** D1 migrations applied to `nanudi-db`; the Worker deployed to https://nanudi.alealcocer08.workers.dev, built from a clean copy of `cloudflare_deploy` with `NEXT_PUBLIC_SITE_URL` set to that address and the Stripe **test** publishable key; secrets set (`ADMIN_SECRET`, `ADMIN_SETUP_TOKEN`, `CRON_SECRET`, Stripe test keys); a **test-mode** Stripe webhook endpoint (`we_1UmcyXQg7m3vTBsxKo6xB2l6`) pointing at it. Checked live: every page in both languages, images, robots/sitemap, checkout, and a test purchase with 4242… (order #1 in D1, paid, webhook processed).

**Never deploy a build made in a folder with `.env.local`**: OpenNext copies `.env` files into the Worker. `npm run deploy` refuses to run when one is there (`scripts/check-deploy-env.mjs`).


- [ ] **D1. Workers Builds** (deploys on every push): dashboard → Workers & Pages → Create → Import a repository → `salcocer/art-watch-store`.
  - Production branch: `cloudflare_deploy` for now, so every push to it updates the live site; switch it to `main` when `cloudflare_deploy` is merged (`main` can't build for Cloudflare until then).
  - Build command: `npx opennextjs-cloudflare build` · Deploy command: `npx wrangler d1 migrations apply nanudi-db --remote && npx opennextjs-cloudflare deploy` (database migrations first; the OpenNext deploy also creates the cache-tag table and fills the page cache).
  - Non-production branch deploy command: `npx opennextjs-cloudflare upload` (uploads a version without making it live, and fills its page cache). No migrations here: previews share the live database, R2 bucket and Stripe keys, so a branch's migrations must wait until it is the production branch. Anything done on a preview lands in the real data. Cloudflare may not give preview URLs to a Worker with a Durable Object (this one has `DOQueueHandler`); the version is then under Deployments, to make live from there. Turning off builds for non-production branches is fine too.
  - The build's API token needs **D1 Edit** for the migrations; if the first deploy fails on permissions, edit the token under Settings → Build.
  - From your computer instead: `npm run deploy` does the same three steps, from a clean checkout only (see above).
- [ ] **D2. Variables.** Cloudflare separates what the build needs from what the running site needs:

  | Variable | Build variables | Runtime (Settings → Variables and Secrets) |
  |---|---|---|
  | `NEXT_PUBLIC_SITE_URL` = `https://nanudi.alealcocer08.workers.dev` until launch, then `https://nanudi.com` | ✅ (built into the pages) | ✅ |
  | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (`pk_test_…` until Stripe live mode) | ✅ | ✅ |
  | `UPLOADS_PUBLIC_URL` = `https://files.nanudi.com` | | ✅ |
  | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` (secrets) | | ✅ |
  | `ADMIN_SECRET`, `ADMIN_SETUP_TOKEN`, `CRON_SECRET` (secrets) | | ✅ |

  Secrets can also be set from the terminal: `npx wrangler secret put STRIPE_SECRET_KEY`.

  **Set the build variables before the first push after connecting the repository.** Without them the build still succeeds and deploys, but the payment form doesn't load and links point to `localhost`.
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
- Cloudflare: [D1](https://developers.cloudflare.com/d1/), [D1 limits](https://developers.cloudflare.com/d1/platform/limits/), [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/), [D1 Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/), [Images binding](https://developers.cloudflare.com/images/transform-images/bindings/), [Images pricing](https://developers.cloudflare.com/images/pricing), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [node:crypto in Workers](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/)
