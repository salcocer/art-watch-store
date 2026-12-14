# Deploying on Cloudflare

Step-by-step plan for moving Nanudi from Vercel to Cloudflare Workers. The work happens on the `cloudflare_deploy` branch, and `main` stays ready for Vercel until this branch is merged. Tick items off as you go.

Next.js runs on Cloudflare through the [OpenNext adapter](https://opennext.js.org/cloudflare) (`@opennextjs/cloudflare`). Workers are a lightweight JavaScript runtime, not a full Node.js server, so a few parts of the app have to change. Part B lists them, in the order to do them.

This guide replaces section 3 (Hosting) of [GO_LIVE.md](GO_LIVE.md). Everything else in GO_LIVE.md still applies.

**The tests decide when it works.** The same test suites run on `main` (Vercel) and on this branch ([docs/testing.md](docs/testing.md)): 40 unit tests, 27 smoke tests over HTTP and 14 browser tests. The migration is done when all of them pass against the Cloudflare preview (C2) as they do on `main`. Change a test only where the behaviour is meant to change, as the steps below say.

## What changes

| Today (Vercel) | On Cloudflare | Where in the code |
|---|---|---|
| Vercel Functions run the app | A Worker built with OpenNext | `wrangler.jsonc`, `open-next.config.ts` (new) |
| Postgres connection shared between requests | One connection per request, through **Hyperdrive** | `src/db/index.ts` |
| Vercel Blob stores uploaded photos | **R2** bucket, public at `files.nanudi.com` | `src/lib/admin/storage.ts` |
| `sharp` resizes uploads on the server | **Images binding** resizes them | `src/lib/admin/storage.ts` |
| `sharp` + files on disk draw product mockups | The admin's **browser** draws them (`<canvas>`) | `src/lib/admin/mockup.ts`, `src/app/api/admin/mockup/route.ts` |
| `vercel.json` schedules the daily job | A **Cron Trigger** | `custom-worker.ts` (new), `wrangler.jsonc` |
| Next's cache (`unstable_cache`, `revalidateTag`) | R2 (pages) + D1 (tags) + a Durable Object queue | `open-next.config.ts` |
| `next/image` optimisation | **Images binding** | `wrangler.jsonc` |
| Stripe SDK on Node's `https` | Stripe SDK on `fetch` and Web Crypto | `src/lib/stripe.ts`, `src/app/api/stripe/webhook/route.ts` |

## What it costs

| Service | Price | Expected for Nanudi |
|---|---|---|
| Workers Paid plan | $5/month per account: 10M requests and 30M CPU-ms included. Includes Hyperdrive, Durable Objects and D1 allowances. | $5 |
| R2 (photos and page cache) | 10 GB free, then $0.015/GB-month. No download fees. | $0 |
| Images (uploads and `next/image`) | 5,000 unique transformations a month included, then $0.50 per 1,000 | $0 at launch. Check the usage after the first month. |
| Neon Postgres | Free tier to start | $0 |
| **Total** | | **about $5/month** (Vercel Pro: about $20/month per member) |

---

## Part A: Accounts and resources

Use a Cloudflare account owned by the business, not a personal one.

- [ ] **A1. Workers Paid plan.** Cloudflare dashboard → Workers & Pages → Plans → Workers Paid ($5/month). The free plan's 3 MiB app size limit is too small.
- [ ] **A2. Domain on Cloudflare.** Add `nanudi.com` to the account and switch the nameservers at the registrar, or transfer the domain to Cloudflare Registrar. The public photo domain (A5) and the Worker's own domain (D3) both need it.
- [ ] **A3. Postgres database.** Create a Neon project in the EU (Frankfurt). Copy the **direct** connection string, not the pooled `-pooler` one: Hyperdrive does the pooling. Turn on backups.
- [ ] **A4. Hyperdrive**, with query caching **off**. Cached reads would show stale stock and orders for up to 60 seconds.
  ```bash
  npx wrangler hyperdrive create nanudi-db --connection-string="<NEON DIRECT URL>" --caching-disabled
  ```
  Copy the `id` it prints into `wrangler.jsonc` (B1).
- [ ] **A5. R2 bucket for uploaded photos.**
  ```bash
  npx wrangler r2 bucket create nanudi-uploads --location weur
  ```
  Then in the dashboard: R2 → `nanudi-uploads` → Settings → Public access → **Custom domain** → `files.nanudi.com`. Don't use the `r2.dev` address in production: it's rate-limited.
- [ ] **A6. R2 bucket for the page cache** (private).
  ```bash
  npx wrangler r2 bucket create nanudi-next-cache --location weur
  ```
- [ ] **A7. D1 database for cache tags.**
  ```bash
  npx wrangler d1 create nanudi-next-tags
  ```
  Copy the `database_id` into `wrangler.jsonc` (B1).
- [ ] **A8. Resend.** Same as on Vercel: verify `nanudi.com` and create an API key. With the domain on Cloudflare, Resend can add its DNS records for you.

## Part B: Code changes (the migration)

Do these in order, and commit after each step. Before moving on: `npm run typecheck`, `npm run lint` and `npm test` pass, and from B2 on, the site tests pass against the preview (C2).

### B1. Add OpenNext and Wrangler

- [ ] Install the packages. Use the adapter version that supports the installed Next.js (16.5.x); its releases list the supported versions.
  ```bash
  npm install @opennextjs/cloudflare@latest
  npm install --save-dev wrangler@latest
  ```
- [ ] `wrangler.jsonc` at the project root (fill in the IDs from Part A):
  ```jsonc
  {
    "$schema": "node_modules/wrangler/config-schema.json",
    "name": "nanudi",
    "main": "custom-worker.ts",
    "compatibility_date": "2026-12-01",
    "compatibility_flags": ["nodejs_compat", "global_fetch_strictly_public"],
    "assets": { "directory": ".open-next/assets", "binding": "ASSETS" },
    "services": [{ "binding": "WORKER_SELF_REFERENCE", "service": "nanudi" }],
    "hyperdrive": [{ "binding": "HYPERDRIVE", "id": "<HYPERDRIVE ID>", "localConnectionString": "postgres://postgres:postgres@localhost:5432/nanudi" }],
    "r2_buckets": [
      { "binding": "UPLOADS", "bucket_name": "nanudi-uploads" },
      { "binding": "NEXT_INC_CACHE_R2_BUCKET", "bucket_name": "nanudi-next-cache" }
    ],
    "d1_databases": [{ "binding": "NEXT_TAG_CACHE_D1", "database_name": "nanudi-next-tags", "database_id": "<D1 ID>" }],
    "durable_objects": { "bindings": [{ "name": "NEXT_CACHE_DO_QUEUE", "class_name": "DOQueueHandler" }] },
    "migrations": [{ "tag": "v1", "new_sqlite_classes": ["DOQueueHandler"] }],
    "images": { "binding": "IMAGES" },
    "triggers": { "crons": ["0 7 * * *"] },
    "observability": { "enabled": true }
  }
  ```
- [ ] `open-next.config.ts`:
  ```ts
  import { defineCloudflareConfig } from "@opennextjs/cloudflare";
  import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
  import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
  import d1NextTagCache from "@opennextjs/cloudflare/overrides/tag-cache/d1-next-tag-cache";

  export default defineCloudflareConfig({
    incrementalCache: r2IncrementalCache,
    queue: doQueue,
    tagCache: d1NextTagCache,
  });
  ```
- [ ] `package.json` scripts. Keep `build` as it is (migrations, then `next build`); OpenNext calls it.
  ```json
  "preview": "opennextjs-cloudflare build && opennextjs-cloudflare preview",
  "deploy": "opennextjs-cloudflare build && opennextjs-cloudflare deploy",
  "upload": "opennextjs-cloudflare build && opennextjs-cloudflare upload",
  "cf-typegen": "wrangler types --env-interface CloudflareEnv cloudflare-env.d.ts"
  ```
- [ ] At the end of `next.config.ts`: `import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare"; initOpenNextCloudflareForDev();`. This lets `npm run dev` use local copies of the bindings (R2, Images, Hyperdrive).
- [ ] `.dev.vars` with `NEXTJS_ENV=development`. Add `.open-next` and `.wrangler` to `.gitignore`.
- [ ] `public/_headers`, so built files are cached for good:
  ```
  /_next/static/*
    Cache-Control: public,max-age=31536000,immutable
  ```
- [ ] Run `npm run cf-typegen` and commit `cloudflare-env.d.ts`.
- [ ] Delete `.claude/launch.json` only if the team agrees (it's a teammate's local setup).

### B2. Database: one connection per request (`src/db/index.ts`)

Workers don't allow a connection opened during one request to be used by another. Today `getDb()` keeps one client for the whole server, which fails as soon as two visitors arrive together.

- [ ] In production, build the client from `getCloudflareContext().env.HYPERDRIVE.connectionString` with `postgres(url, { max: 5, fetch_types: false, prepare: true })`. Note `prepare: true`: Hyperdrive needs it, and today's `prepare: false` (meant for Neon's pooler) makes queries hang there.
- [ ] Cache the client per request with React's `cache()`, never at module level.
- [ ] Keep the seed check, but run it once per Worker instance (a module-level "seeded" flag), not on every request.
- [ ] Keep PGlite for local `npm run dev` without Hyperdrive. Make sure it **isn't bundled** into the Worker: it's 27 MB and the paid plan allows 10 MiB compressed. Check the size in the `opennextjs-cloudflare build` / `wrangler deploy --dry-run` output.
- [ ] Replace the `process.env.VERCEL` guard with the Cloudflare equivalent (no Hyperdrive binding in production → clear error).
- [ ] `scripts/db-migrate.mjs` keeps running before every build with `DATABASE_URL` (the Neon direct URL, set as a **build** variable in D2). The Worker itself never reads `DATABASE_URL`.
- [ ] Keep `PGLITE_DIR` working for local development: the test runner uses it to start on an empty database. `tests/unit/database.test.ts` must keep passing (new databases get the whole catalog).

### B3. Photo uploads (`src/lib/admin/storage.ts`)

`sharp` is compiled native code and can't run in a Worker.

- [ ] Replace `sharp` in `saveImage()` with the Images binding: `env.IMAGES.input(stream).transform({ width, height, fit, gravity, rotate? }).output({ format: "image/jpeg", quality: 82 })`.
  - Square product photos used `position: "attention"` (smart crop). Use `fit: "cover", gravity: "auto"` and compare the results on a few real photos.
  - Check that phone photos come out upright (EXIF rotation).
  - Keep the white `#f9f9f9` background for transparent PNGs (`background` option).
- [ ] Replace `@vercel/blob` in `storeFile()` with `env.UPLOADS.put(key, data, { httpMetadata: { contentType } })`. The public URL is `https://files.nanudi.com/<key>`.
- [ ] `isOurUpload()`: accept `files.nanudi.com` instead of `*.public.blob.vercel-storage.com`. In `tests/unit/uploads.test.ts`, change the Blob address in `UPLOADED` to the R2 one (`https://files.nanudi.com/product/<id>.jpg`); the test then fails until B7 is done too.
- [ ] Local development: the R2 and Images bindings run locally through `initOpenNextCloudflareForDev()`, so drop the `public/uploads/` fallback, or keep it only when there's no `UPLOADS` binding.
- [ ] Remove `@vercel/blob` from `package.json`, and update the comment in `src/app/api/admin/upload/route.ts` about Vercel's 4.5 MB limit (Workers accept 100 MB).

### B4. Product mockups (`src/lib/admin/mockup.ts`, `src/app/api/admin/mockup/route.ts`)

The mockup pipeline works on raw pixels (a dial clip mask, hands drawn on top) and reads the base photos from `assets/mockups/` on disk. The Images binding can't do pixel work, and Workers have no disk.

- [ ] Move the rendering to the admin's browser: the same steps with `<canvas>`. Load the artwork, warp it into the dial, apply the clip from `steel-dial.json`, draw the hands as SVG, and export a JPEG. Upload the result through the normal upload route (`purpose: "product"`).
- [ ] Serve the base photos (`leather.jpg`, `steel.jpg`, `steel-dial.json`) to signed-in admins only: put them in R2 under a private prefix, behind a small admin route. They're other sellers' listing photos, so don't make them public.
- [ ] Delete the server mockup route, remove `sharp` from `dependencies`, and drop the `outputFileTracingIncludes` entries in `next.config.ts`.
- [ ] Compare a few mockups before and after: dial position, hands, colours.

### B5. Stripe (`src/lib/stripe.ts`, `src/app/api/stripe/webhook/route.ts`)

- [ ] `new Stripe(key, { httpClient: Stripe.createFetchHttpClient() })`. The default client uses Node's `https`, which hangs on Workers.
- [ ] Webhook: `await stripe.webhooks.constructEventAsync(body, signature, secret, undefined, Stripe.createSubtleCryptoProvider())` instead of `constructEvent`.
- [ ] The smoke test "verifies signatures and handles each event once" checks the signature code against the preview. Then test real events with `stripe listen --forward-to localhost:8787/api/stripe/webhook`: a paid order, an expired checkout and a refund.

### B6. Daily job (`custom-worker.ts`, new)

- [ ] Wrap the OpenNext Worker and add a `scheduled()` handler that calls the existing route, so the job logic stays in one place:
  ```ts
  // @ts-ignore `.open-next/worker.js` is generated at build time
  import { default as handler } from "./.open-next/worker.js";

  export default {
    fetch: handler.fetch,
    // Cron Trigger (wrangler.jsonc): runs /api/cron/daily every morning.
    async scheduled(_event, env, ctx) {
      const request = new Request("https://nanudi.com/api/cron/daily", { headers: { authorization: `Bearer ${env.CRON_SECRET}` } });
      ctx.waitUntil(handler.fetch(request, env, ctx));
    },
  } satisfies ExportedHandler<CloudflareEnv>;

  // @ts-ignore `.open-next/worker.js` is generated at build time
  export { DOQueueHandler } from "./.open-next/worker.js";
  ```
- [ ] Delete `vercel.json`.
- [ ] The smoke tests check `/api/cron/daily` itself. For the trigger: `npx wrangler dev --test-scheduled`, then open `/__scheduled`.

### B7. Images on the shop (`next/image`)

- [ ] The `IMAGES` binding (B1) turns on `next/image` optimisation. Nothing else to set for photos in `/public`.
- [ ] In `images.remotePatterns` (`next.config.ts`), replace the Vercel Blob entry with `files.nanudi.com`. Without it, photos uploaded in the admin panel don't load on the shop. `tests/unit/uploads.test.ts` passes again once this and `isOurUpload()` (B3) agree.
- [ ] After launch, check Images → Usage. The shop's photos come in several widths and formats, each a unique transformation.

### B8. Visitor address, admin status page and texts

- [ ] **Visitor address.** The rate limits (`src/lib/rate-limit.ts`) and the admin sign-in limit (`clientIp()` in `src/app/admin/(auth)/actions.ts`) read `x-forwarded-for`. Vercel overwrites that header; Cloudflare passes on whatever the visitor sends and adds the real address at the end, so a bot could dodge the limits. Read `cf-connecting-ip` first (set by Cloudflare, can't be faked), and change `from()` in `tests/unit/rate-limit.test.ts` to send it. The smoke tests already send both headers.

- [ ] **Ajustes → Sistema** (`src/app/admin/(panel)/settings/system/page.tsx`): the "Fotos" row checks `BLOB_READ_WRITE_TOKEN`. Check the `UPLOADS` binding instead. The "Base de datos" row should check the `HYPERDRIVE` binding.
- [ ] Search for other mentions of Vercel in user-facing text: `grep -rn -i vercel src`.

### B9. Docs

- [ ] `.env.example`: remove `BLOB_READ_WRITE_TOKEN`. Explain that `DATABASE_URL` is only for migrations at build time, and add `.dev.vars`.
- [ ] `docs/admin.md` → the "Deploy" section for Cloudflare. `GO_LIVE.md` section 3 → point here. `TODO.md` and `README.md`: update any Vercel mentions.

## Part C: Testing before deploying

Details on the suites: [docs/testing.md](docs/testing.md).

- [ ] **C1. After every step:** `npm test` (unit tests, no server needed), `npm run typecheck`, `npm run lint`.
- [ ] **C2. The site tests against the Workers runtime.** `npm run preview` runs the real Workers runtime locally on port 8787; most Workers-only problems (the database, `sharp`, `fs`, Stripe's HTTP client) only show up there.
  1. An **empty** local Postgres for Hyperdrive's `localConnectionString` (B1), e.g. `docker run -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=nanudi postgres:17`, then `DATABASE_URL=postgres://postgres:postgres@localhost:5432/nanudi npm run db:migrate`.
  2. Put the test settings in `.env.local`, which both the preview and the test runner read: `ADMIN_SETUP_TOKEN` (16+ characters), `ADMIN_SECRET` (32+), `CRON_SECRET`, and Stripe **test** keys with a `STRIPE_WEBHOOK_SECRET`. (Without `TEST_URL`, the runner invents these; with it, the tests must know the preview's values.)
  3. `npm run preview`, then in another terminal: `TEST_URL=http://localhost:8787 npm run test:site`.
  4. All 14 browser tests and 27 smoke tests pass. To run them again, start from an empty database (the browser test creates the first owner account).
- [ ] **C3. What the tests don't cover**, by hand on the preview:
  - [ ] A full payment with test card `4242 4242 4242 4242`, with `stripe listen` forwarding (B5): the order in Admin → Pedidos, stock going down, then a refund
  - [ ] Mockups (B4), banners, blog covers; a phone photo comes out upright
  - [ ] Editing a text or a product in the admin shows on the shop right away (the D1 tag cache)
  - [ ] The Cron Trigger (B6)
- [ ] **C4. Size:** the build output's compressed Worker size is under 10 MiB.
- [ ] **C5. CI.** Add a job to `.github/workflows/ci.yml` like the existing `site` job: a `postgres` service, `npm run db:migrate`, `npx opennextjs-cloudflare build`, start `npx opennextjs-cloudflare preview` in the background, wait for port 8787, then `TEST_URL=http://localhost:8787 npm run test:site`. When this branch is merged, it replaces the `next start` job.

## Part D: First deploy

- [ ] **D1. Workers Builds** (deploys on every push): dashboard → Workers & Pages → Create → Import a repository → `salcocer/art-watch-store`.
  - Production branch: `main` once merged; until then, deploy `cloudflare_deploy` to a preview.
  - Build command: `npx opennextjs-cloudflare build` · Deploy command: `npx opennextjs-cloudflare deploy`
- [ ] **D2. Variables.** Cloudflare separates build-time variables from runtime variables:

  | Variable | Build variables | Runtime secrets (Settings → Variables and Secrets) |
  |---|---|---|
  | `NEXT_PUBLIC_SITE_URL` = `https://nanudi.com` | ✅ (inlined into the pages) | ✅ |
  | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | ✅ | ✅ |
  | `DATABASE_URL` (Neon direct URL, for migrations) | ✅ | |
  | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | | ✅ |
  | `ADMIN_SECRET`, `ADMIN_SETUP_TOKEN`, `CRON_SECRET` | | ✅ |
  | `RESEND_API_KEY`, `CONTACT_TO`, `CONTACT_FROM` | | ✅ |

  Runtime secrets can also be set from the terminal: `npx wrangler secret put STRIPE_SECRET_KEY`. `BLOB_READ_WRITE_TOKEN` and `DATABASE_URL_UNPOOLED` are no longer used.
- [ ] **D3. Custom domain:** Worker → Settings → Domains & Routes → add `nanudi.com` (and `www.nanudi.com`, redirecting to `nanudi.com` with a redirect rule).
- [ ] **D4. Stripe webhook:** the URL stays `https://nanudi.com/api/stripe/webhook`, so the live-mode steps in GO_LIVE.md section 4 don't change.
- [ ] **D5. First account:** open `/admin`, create the owner with the setup token, and set up two-factor (as on Vercel).

## Part E: Checks on the live site

- [ ] Everything in GO_LIVE.md section 5.
- [ ] Don't point the test suites at the live site: they create messages, subscribers, test orders and an owner account.
- [ ] Worker → Logs: no errors after browsing the shop and the admin panel.
- [ ] Worker → Settings → Triggers: the cron shows a successful run the next morning.
- [ ] R2 → `nanudi-uploads`: uploaded photos are there and load from `files.nanudi.com`.
- [ ] Images → Usage, after a week.

## Risks and fallback

- **New Next.js versions:** OpenNext usually supports a new Next.js minor within days to weeks. Don't upgrade Next.js on this branch without checking the adapter's release notes first.
- **App size:** if the Worker goes over 10 MiB compressed, look first at PGlite (B2), then other large server-only dependencies.
- **CPU time:** sign-in hashes the password with `scrypt` (about 32 MB of memory, tens of milliseconds of CPU), well within the Worker limits (128 MB, 30 s by default).
- **Fallback:** until this branch is merged, `main` deploys to Vercel as it is. If something blocks the migration, launch on Vercel and come back to this later.

## Sources

- OpenNext for Cloudflare: [get started](https://opennext.js.org/cloudflare/get-started), [caching](https://opennext.js.org/cloudflare/caching), [custom worker](https://opennext.js.org/cloudflare/howtos/custom-worker), [databases](https://opennext.js.org/cloudflare/howtos/db), [environment variables](https://opennext.js.org/cloudflare/howtos/env-vars), [images](https://opennext.js.org/cloudflare/howtos/image), [Stripe](https://opennext.js.org/cloudflare/howtos/stripeAPI)
- Cloudflare: [Hyperdrive with Postgres.js](https://developers.cloudflare.com/hyperdrive/examples/connect-to-postgres/postgres-drivers-and-libraries/postgres-js/), [Hyperdrive query caching](https://developers.cloudflare.com/hyperdrive/concepts/query-caching/), [Hyperdrive pricing](https://developers.cloudflare.com/hyperdrive/platform/pricing), [Images binding](https://developers.cloudflare.com/images/transform-images/bindings/), [Images pricing](https://developers.cloudflare.com/images/pricing), [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/), [node:crypto in Workers](https://developers.cloudflare.com/workers/runtime-apis/nodejs/crypto/)
