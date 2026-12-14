# Tests

Three suites. CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs all of them on every push: the unit tests, then the browser and smoke tests against the built Worker running in Cloudflare's local runtime (workerd), with empty local copies of its D1 database and R2 buckets.

| Suite | Command | What it checks | Needs |
|---|---|---|---|
| Unit | `npm test` (on a real local D1) | Database migrations and seeding, stock holds (including racing checkouts), recording paid orders (duplicate and concurrent events, editions, oversold), rate limits (including Cloudflare's address header), passwords, two-factor codes, encryption, API input validation, collection rules, upload addresses and what `next/image` accepts | Nothing |
| Smoke | `npm run test:smoke` | Over HTTP: every page in the sitemap (both languages), 404s, redirects, security headers, robots.txt, sitemap, icons, share image, image optimisation, admin redirects, and every public API (contact, newsletter + rate limit, checkout, Stripe webhook signatures, daily job, analytics, admin upload/export without a session) | A Worker build |
| Browser | `npm run test:e2e` | In Chromium, desktop and phone size: browse → add to cart → payment page; cart kept across pages; English shop; contact form; newsletter. Admin: first owner account → two-factor → upload a product photo (Images binding → R2) → it loads on the shop → a mockup drawn in the browser → sign out and back in | A Worker build |

`npm run test:site` runs the browser tests, then the smoke tests, on the same Worker (what CI does). Browser tests go first: in the local runtime every request comes from the same address, so the smoke tests' rate-limit check would otherwise block the browser test's newsletter sign-up.

## Running them

```sh
npm test                              # unit tests, a few seconds
npx opennextjs-cloudflare build       # the Worker: once, and after every code change
npx playwright install chromium       # the first time
npm run test:site
```

The unit tests run against real, empty D1 databases in memory: Wrangler's local bindings (`getPlatformProxy`), the same engine `npm run dev` uses. See `tests/unit/helpers/db.ts`.

`test:smoke`, `test:e2e` and `test:site` go through [scripts/test-server.mjs](../scripts/test-server.mjs). It:

1. makes throwaway local storage and applies the D1 migrations to it (the browser test creates the first owner account, so it starts empty);
2. starts the built Worker with `wrangler dev` on a free port, on that storage (D1, R2, the Durable Object);
3. runs the tests, prints the Worker's log if something fails (all of it is saved in `test-results/worker.log`), and stops it. Your `.wrangler/` data is never touched.

### Which settings the tests use

The runner reads `.env.local` like the build does, and fills in what's missing; it passes the result to the Worker (`wrangler dev --var`):

- `ADMIN_SETUP_TOKEN`, `ADMIN_SECRET`, `CRON_SECRET`: test values, so the browser test can create the first account.
- Stripe: with real **test** keys in `.env.local`, checkout opens a real Stripe test session and the payment form must appear. Without keys, placeholders are used: webhook signatures are still verified, and checkout must fail politely. Never run the tests with live keys.

### Against another site (a staging deploy)

Set `TEST_URL` and the runner uses that site instead of starting one:

```sh
TEST_URL=https://staging.example.workers.dev npm run test:site
```

The tests read their settings (`ADMIN_SETUP_TOKEN`, `CRON_SECRET`, Stripe keys) from their own environment, so give them the same values as the site. The smoke tests write test messages, subscribers and orders, and the browser test needs a site without accounts: use a site with its own database, **never the live shop**.

## Adding tests

- Unit tests: `tests/unit/*.test.ts` ([Vitest](https://vitest.dev)). `@/` imports work, and `tests/unit/helpers/db.ts` gives an in-memory database with the migrations applied.
- Smoke tests: `tests/smoke/*.test.ts`. Only HTTP, through the helpers in `tests/smoke/helpers.ts`, so they work on any host.
- Browser tests: `tests/e2e/*.spec.ts` ([Playwright](https://playwright.dev)). Shop tests run on desktop and phone size; the admin tests run once and depend on each other (serial).

When a test fails in CI, the run's **Artifacts** include `test-report` with screenshots, a trace (`npx playwright show-trace <trace.zip>`) and the Worker's log.
