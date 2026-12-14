# Tests

Three suites. CI ([.github/workflows/ci.yml](../.github/workflows/ci.yml)) runs all of them on every push: the unit tests, then the browser and smoke tests against the built Worker running in Cloudflare's local runtime (workerd), with a real Postgres behind its Hyperdrive binding.

| Suite | Command | What it checks | Needs |
|---|---|---|---|
| Unit | `npm test` | Database migrations and seeding, rate limits (including Cloudflare's address header), passwords, two-factor codes, encryption, API input validation, collection rules, upload addresses and what `next/image` accepts | Nothing |
| Smoke | `npm run test:smoke` | Over HTTP: every page in the sitemap (both languages), 404s, redirects, security headers, robots.txt, sitemap, icons, share image, image optimisation, admin redirects, and every public API (contact, newsletter + rate limit, checkout, Stripe webhook signatures, daily job, analytics, admin upload/export without a session) | A Worker build and an empty Postgres |
| Browser | `npm run test:e2e` | In Chromium, desktop and phone size: browse → add to cart → payment page; cart kept across pages; English shop; contact form; newsletter. Admin: first owner account → two-factor → upload a product photo (Images binding → R2) → it loads on the shop → a mockup drawn in the browser → sign out and back in | A Worker build and an empty Postgres |

`npm run test:site` runs the browser tests, then the smoke tests, on the same Worker (what CI does). Browser tests go first: in the local runtime every request comes from the same address, so the smoke tests' rate-limit check would otherwise block the browser test's newsletter sign-up.

## Running them

```sh
npm test                              # unit tests, a few seconds
npx opennextjs-cloudflare build       # the Worker: once, and after every code change
npx playwright install chromium       # the first time
DATABASE_URL=postgres://postgres:postgres@localhost:5432/nanudi npm run test:site
```

`test:smoke`, `test:e2e` and `test:site` go through [scripts/test-server.mjs](../scripts/test-server.mjs). It:

1. applies the migrations to `DATABASE_URL`, which must be an **empty** Postgres database (the browser test creates the first owner account);
2. starts the built Worker with `wrangler dev` on a free port, with its Hyperdrive binding pointed at that database and throwaway local R2, D1 and Durable Object storage;
3. runs the tests, prints the Worker's log if something fails (all of it is saved in `test-results/worker.log`), and stops it.

### A local Postgres

Any empty Postgres 15+ will do. The quickest, with Docker:

```sh
docker run -d --name nanudi-test-db -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=nanudi postgres:17
```

To start the next run from empty: `docker exec nanudi-test-db psql -U postgres -c "DROP DATABASE nanudi WITH (FORCE)" -c "CREATE DATABASE nanudi"`.

Without Docker, the [`embedded-postgres`](https://www.npmjs.com/package/embedded-postgres) npm package downloads and runs a real PostgreSQL in a folder of your choice. PGlite's socket server is **not** enough: it can't serve several connections at once, and every request on Workers opens its own.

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
