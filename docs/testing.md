# Tests

Three suites. CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs all of them on every push to `main` and `cloudflare_deploy`: the unit tests once, and the smoke and browser tests twice, with the embedded database and with real Postgres.

| Suite | Command | What it checks | Needs |
|---|---|---|---|
| Unit | `npm test` | Database migrations and seeding, rate limits, passwords, two-factor codes, encryption, API input validation, collection rules, which upload addresses `next/image` accepts | Nothing |
| Smoke | `npm run test:smoke` | Over HTTP: every page in the sitemap (both languages), 404s, redirects, security headers, robots.txt, sitemap, icons, share image, image optimisation, admin redirects, and every public API (contact, newsletter + rate limit, checkout, Stripe webhook signatures, daily job, analytics, admin upload/export without a session) | A production build |
| Browser | `npm run test:e2e` | In Chromium, desktop and phone size: browse → add to cart → payment page; cart kept across pages; English shop; contact form; newsletter. Admin: first owner account → two-factor → upload a product photo → it shows on the shop → sign out and back in | A production build |

`npm run test:site` runs the browser tests, then the smoke tests, on the same server (what CI does). Browser tests go first: if every request comes from the same address (as in a Cloudflare preview), the smoke tests' rate-limit check would otherwise block the browser test's newsletter sign-up.

## Running them

```sh
npm test                 # unit tests, a few seconds
npm run build            # once, and after every code change
npm run test:smoke       # or test:e2e, or test:site for both
```

The first time, install the browser: `npx playwright install chromium`.

`test:smoke`, `test:e2e` and `test:site` go through [scripts/test-server.mjs](../scripts/test-server.mjs): it starts the production build (`next start`) on a free port with an **empty** database, runs the tests, prints the app's log if something fails, and stops it. Your `.data/` database is never touched. Uploaded test photos land in `public/uploads/` (ignored by git).

### Which settings the tests use

The runner reads `.env.local` like `next start` does, and fills in what's missing:

- `ADMIN_SETUP_TOKEN`, `ADMIN_SECRET`, `CRON_SECRET`: test values, so the browser test can create the first account.
- Stripe: with real **test** keys in `.env.local`, checkout opens a real Stripe test session and the payment form must appear. Without keys, placeholders are used: webhook signatures are still verified, and checkout must fail politely. Never run the tests with live keys.

### Against Postgres

Set `DATABASE_URL` to an **empty** database, then `npm run build` (this applies the migrations) and `npm run test:site`. The browser test creates the first owner account, so the database must have none.

### Against another site (a Cloudflare preview, a staging deploy)

Set `TEST_URL` and the runner uses that site instead of starting one:

```sh
TEST_URL=http://localhost:8787 npm run test:site
```

The tests read their settings (`ADMIN_SETUP_TOKEN`, `CRON_SECRET`, Stripe keys) from their own environment, so give them the same values as the site. The smoke tests write test messages, subscribers and orders, and the browser test needs a site without accounts: use a preview or staging site with its own database, **never the live shop**.

## Adding tests

- Unit tests: `tests/unit/*.test.ts` ([Vitest](https://vitest.dev)). `@/` imports work, and `tests/unit/helpers/db.ts` gives an in-memory database with the migrations applied.
- Smoke tests: `tests/smoke/*.test.ts`. Only HTTP, through the helpers in `tests/smoke/helpers.ts`, so they work on any host.
- Browser tests: `tests/e2e/*.spec.ts` ([Playwright](https://playwright.dev)). Shop tests run on desktop and phone size; the admin tests run once and depend on each other (serial).

When a test fails in CI, the run's **Artifacts** include `test-report-*` with screenshots and a trace: open it with `npx playwright show-trace <trace.zip>`.
