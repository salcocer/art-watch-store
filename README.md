# Nanudi

The online store for Nanudi: anime watches with printed dials, limited editions, one-of-one pieces and bespoke commissions. Spanish by default, English under `/en`.

One Next.js app holds the shop, its API and the team's admin panel. It runs on **Cloudflare Workers** (through OpenNext), keeps its data in **Cloudflare D1**, stores photos in **R2**, sends email through **Cloudflare Email Service** and takes payments with **Stripe**. What's left before launch is in [TODO.md](TODO.md).

- **Live (Stripe test mode):** https://nanudi.alealcocer08.workers.dev, from the `cloudflare_deploy` branch
- **nanudi.es** is the new shop's address; **nanudi.com** is still the old Shopify shop until it moves to Cloudflare and redirects to nanudi.es

**Contents**

1. [Overview](#1-overview)
2. [Run it locally](#2-run-it-locally)
3. [Settings](#3-settings)
4. [Code layout](#4-code-layout)
5. [The shop](#5-the-shop)
6. [The database](#6-the-database)
7. [Payments (Stripe)](#7-payments-stripe)
8. [The admin panel](#8-the-admin-panel)
9. [Email](#9-email)
10. [Photos and uploads](#10-photos-and-uploads)
11. [The daily job](#11-the-daily-job)
12. [Security](#12-security)
13. [Hosting and deploys (Cloudflare)](#13-hosting-and-deploys-cloudflare)
14. [Tests and CI](#14-tests-and-ci)
15. [When something goes wrong](#15-when-something-goes-wrong)

---

## 1. Overview

```mermaid
flowchart LR
  shopper["Shopper's browser<br/>shop · cart · checkout"]
  team["Team's browser<br/>/admin"]

  subgraph cf["Cloudflare Worker: one Next.js app (OpenNext)"]
    proxy["proxy.ts<br/>languages · admin redirect"]
    pages["Pages<br/>(server-rendered)"]
    api["API routes<br/>/api/*"]
    actions["Server actions<br/>(admin forms)"]
    cron["Cron Trigger, 07:00 UTC"]
  end

  db[("D1<br/>shop database")]
  r2[("R2<br/>uploaded photos")]
  images["Images binding<br/>resizing"]
  stripe["Stripe<br/>payments · tax · receipts"]
  mail["Email Service<br/>EMAIL binding"]

  shopper --> proxy --> pages
  team --> proxy
  shopper -- "forms, checkout, analytics" --> api
  team -- "uploads, exports" --> api
  team --> actions
  pages --> db
  api --> db
  actions --> db
  api -- "create checkout" --> stripe
  actions -- "refunds, codes, quotes" --> stripe
  shopper -- "card details, in Stripe's iframe" --> stripe
  stripe -- "webhook: paid, expired, refunded…" --> api
  api --> images --> r2
  shopper -. "photos (files.nanudi.es)" .-> r2
  actions --> mail
  api --> mail
  cron -- "GET /api/cron/daily" --> api
```

| Data | Lives in | Why |
|---|---|---|
| Catalog, orders, stock, messages, content, team accounts | D1 (`nanudi-db`) | One source of truth, edited in the admin panel |
| The cart | The shopper's browser (`localStorage`) | No account needed; prices are always recomputed on the server |
| Card details | Stripe only | The site never sees them (Stripe's iframe) |
| Uploaded photos | R2 (`nanudi-uploads`) | Files don't belong in the database |
| Built-in photos | `public/images/` in git | Shipped with the code |

### Stack

| Layer | What | Notes |
|---|---|---|
| Framework | Next.js 16.5 App Router, React 19.3, TypeScript 6 (strict) | APIs differ from older Next.js: read `node_modules/next/dist/docs/` before changing framework code |
| UI | Plain CSS (`src/app/globals.css`, `src/app/admin/admin.css`), Montserrat via `next/font` | No CSS framework. Navy and teal on cream |
| Database | Cloudflare D1 (SQLite) through Drizzle ORM | A local copy in `.wrangler/` for development and tests |
| Validation | Zod | Every API body (`src/lib/schemas.ts`) |
| Payments | Stripe: embedded Checkout form, Stripe Tax, promotion codes | `stripe` 23, `@stripe/react-stripe-js` 8 |
| Email | Cloudflare Email Service (`EMAIL` binding) | `src/lib/mail.ts` |
| Files | R2, resized by the Images binding | |
| Hosting | Cloudflare Workers through `@opennextjs/cloudflare`; D1, R2, Durable Objects, Cron Triggers | Workers Paid plan |
| Tests | Vitest (unit, smoke), Playwright (browser) | GitHub Actions on every push |

## 2. Run it locally

**Needs:** Node.js 22 (`.nvmrc`; 20.9 minimum), npm, git. Optional: the [Stripe CLI](https://docs.stripe.com/stripe-cli) for payments.

1. **Install**
   ```sh
   git clone git@github.com:salcocer/art-watch-store.git
   cd art-watch-store
   npm install
   ```
2. **Settings:** `cp .env.example .env.local`, then set at least `ADMIN_SECRET`, `ADMIN_SETUP_TOKEN` and `CRON_SECRET` ([Settings](#3-settings)).
3. **Run:** `npm run dev` → http://localhost:3000 (Spanish) and http://localhost:3000/en. It first applies the database migrations to the local D1 copy in `.wrangler/`; the first page load fills in the starter catalog. R2 and Images work locally too, with their data in `.wrangler/`.
4. **Admin:** http://localhost:3000/admin → **Primera configuración** (your `ADMIN_SETUP_TOKEN`, name, email, a 12+ character password) → scan the QR code with an authenticator app → type the code.
5. **Payments (optional):** put Stripe **test** keys in `.env.local` (`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`), then forward Stripe's events:
   ```sh
   stripe listen --api-key sk_test_... \
     --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,charge.dispute.created \
     --forward-to localhost:3000/api/stripe/webhook
   ```
   Put the `whsec_…` it prints in `STRIPE_WEBHOOK_SECRET` and restart `npm run dev`. `--api-key` makes the CLI listen to Nanudi's sandbox even if it's logged in to another account. [Test cards](#test-mode).
6. **Email:** nothing to set. Locally the `EMAIL` binding only simulates sending: each email is printed in the terminal.

Without any keys the site still runs: the cart works, checkout says it opens soon, and the forms point people to the email address.

| Command | What |
|---|---|
| `npm run dev` | Development server (applies local migrations first) |
| `npm run preview` | Build the Worker and run it in Cloudflare's local runtime (port 8787) |
| `npm run deploy` | Build, migrate and deploy to Cloudflare by hand ([Deploys](#deploys)) |
| `npm run typecheck` · `npm run lint` | Type and lint checks |
| `npm test` | Unit tests |
| `npm run test:site` | Browser + smoke tests against the built Worker ([Tests](#14-tests-and-ci)) |
| `npm run db:generate` | New migration after editing `src/db/schema.ts` |
| `npm run db:migrate` · `npm run db:migrate:remote` | Apply migrations to the local D1 copy · to production |
| `npm run cf-typegen` | Regenerate binding types after changing `wrangler.jsonc` |

**Start over:** stop the dev server and delete `.wrangler/`. **After pulling new migrations**, restart `npm run dev`. Only one `next dev` can run per folder. **The Cron Trigger locally:** `npx wrangler dev --test-scheduled`, then open `http://localhost:8787/__scheduled`.

## 3. Settings

Locally in `.env.local` (copy `.env.example`). In production, in Cloudflare → Workers & Pages → `nanudi` → Settings: **build variables** (Settings → Build → Variables and secrets) for the ones marked *build*, and **runtime variables and secrets** (Settings → Variables and Secrets) for all of them. `NEXT_PUBLIC_*` values are built into the pages, so changing one only takes effect after a new build. The Cloudflare resources (D1, R2, Images, Email) are **bindings** in `wrangler.jsonc`, not variables.

| Variable | For | Local | Production |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` (*build*) | Stripe return links, sitemap, share previews, links in emails | `http://localhost:3000` | `https://nanudi.es` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` (*build*) | The payment form | `pk_test_…` | `pk_test_…` until Stripe live mode, then `pk_live_…` |
| `STRIPE_SECRET_KEY` (secret) | Checkout, refunds, codes | `sk_test_…` | `sk_test_…`, then a restricted live key `rk_live_…` |
| `STRIPE_WEBHOOK_SECRET` (secret) | Webhook signatures | From `stripe listen` | From the Dashboard webhook endpoint |
| `ADMIN_SECRET` (secret) | Encrypts two-factor secrets, commission links and the keys saved in the panel | 32+ random characters | 32+ random characters. **Never change it**: everyone would have to set up two-factor again |
| `ADMIN_SETUP_TOKEN` (secret) | Creating the first owner account | Any 16+ characters | 16+ random characters |
| `CRON_SECRET` (secret) | Protects `/api/cron/daily` | Any | Random (the Cron Trigger sends it) |
| `UPLOADS_PUBLIC_URL` | Address of uploaded photos | Empty (served at `/files/…`) | `https://files.nanudi.es` once the bucket has that domain |
| `CONTACT_TO` | The shop's inbox: forms, customers' replies | `wrangler.jsonc` → `vars` | `team@nanudi.es` |
| `CONTACT_FROM` | The sender of every email, `Name <address>` on nanudi.es | `wrangler.jsonc` → `vars` | Same |

Generate a random value: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.

Git ignores every `.env*` and `.dev.vars` file except the examples. Never commit keys. `src/lib/stripe.ts` and `src/lib/mail.ts` import `server-only`, so the build fails if browser code imports them.

## 4. Code layout

```
src/
├── app/
│   ├── [lang]/                  The shop: every public page, in es and en
│   │   ├── layout.tsx           Header, footer, cart drawer, search, metadata
│   │   ├── page.tsx             Home
│   │   ├── products/[slug]/     Product page
│   │   ├── collections/[slug]/  Collection pages
│   │   ├── checkout/  thanks/   Payment page and thank-you page
│   │   ├── bespoke/[token]/     A customer's private commission page
│   │   ├── pages/  blog/  policies/  search/
│   │   └── opengraph-image.jpg  Share preview image
│   ├── admin/                   The admin panel: (auth)/ sign-in, setup, two-factor, invitations; (panel)/ everything behind sign-in
│   ├── api/                     checkout · contact · newsletter · track · stripe/webhook · cron/daily · admin/*
│   ├── files/[...key]/          Uploaded photos, served from R2
│   ├── sitemap.ts  robots.ts  icon.svg  apple-icon.png
│   └── globals.css
├── components/                  Shop components (+ components/admin/)
├── content/                     Starter blog posts and policy pages (copied into an empty database)
├── db/                          schema.ts (every table), index.ts (getDb), batch.ts, seed.ts, seed-data/
├── i18n/                        es.ts, en.ts dictionaries; config
├── lib/                         Server and shared logic (catalog, cart, stripe, orders, mail, rate limits…); admin/ for sessions, permissions, crypto, storage, notifications
└── proxy.ts                     Runs before every page: languages, admin redirect
drizzle/                         SQL migrations + journal
scripts/                         test-server.mjs, check-deploy-env.mjs
public/estudio/                  Base watch photos, lettering, fonts and songs for the admin's studio
wrangler.jsonc                   The Worker: bindings, variables, Cron Trigger
open-next.config.ts              Next's cache on Cloudflare (R2, D1, Durable Object)
custom-worker.ts                 OpenNext's Worker + the daily Cron Trigger
tests/                           unit/ smoke/ e2e/
```

## 5. The shop

### Pages

Every page exists in Spanish (no prefix) and English (`/en/…`).

| Address | What |
|---|---|
| `/` | Slideshow, collection carousel, For Her banner, feature cards, image-and-text sections, favourites carousel, featured product, brand statement, mosaic, trust boxes |
| `/collections/<slug>` | Filters (collection, type, availability, price), sort, grid, pagination. Collections live in the database (Admin → Colecciones); `all` lists everything |
| `/products/<slug>` | Photo gallery (swipe on phones), sticky buy box with matching straps, details, product story, related products |
| `/search?q=` | Results; the header search window shows live results and recently viewed products |
| `/checkout` | Stripe's payment form beside the order summary |
| `/thanks` | After payment; empties the cart |
| `/pages/about` · `/pages/bespoke` · `/pages/contact` · `/pages/faq` | About, commission request form, contact form, FAQ |
| `/blog`, `/blog/<slug>` | Blog |
| `/policies/<slug>` | Shipping, returns, terms, privacy, Aviso legal (`legal-notice`) |
| `/bespoke/<token>` | A customer's private commission page (quote, deposit, sketch, messages) |
| `/files/<key>` | Photos uploaded in the admin panel, from R2 |
| `/sitemap.xml`, `/robots.txt` | For search engines (admin, API, checkout, thanks and private pages excluded) |

### Languages

`src/proxy.ts` maps addresses onto `src/app/[lang]/`: `/en/…` is served as English, `/es/…` redirects (308) to the address without `/es`, and everything else is rewritten internally to Spanish. It skips `/api`, Next's own files and anything with a file extension. For `/admin` it sends visitors without a session cookie to sign-in and adds `X-Robots-Tag: noindex`. Interface text comes from `src/i18n/es.ts` and `en.ts`; the team can override any text in Admin → Contenido → Textos, except the home page's, which are edited section by section in Marketing → Portada.

### Rendering and caching

Pages render on the server for every request, but reading the catalog and content is cached (`unstable_cache`, tags `catalog` and `content`). Saving in the admin panel calls `revalidateTag`, so the next visitor sees the change. On Cloudflare the cache lives in R2 (pages), D1 (`nanudi-next-tags`, so a save reaches every Worker) and a Durable Object queue (`open-next.config.ts`). The catalog is also sent to the browser once, so the cart, search popup and filters work without more requests.

### Cart

Client-side (`src/lib/cart.ts`), in `localStorage` with a random cart token. The browser only sends product slugs, quantities and the token; prices, stock and tax are always worked out on the server. The token lets a new checkout release the stock the same cart held in an earlier one.

### Images, SEO and analytics

- **Photos** go through `next/image` (`components/media.tsx`), resized by the Images binding. Uploads served at `/files/…` are shown as they are (already resized). Without a photo, a drawn placeholder watch is shown; in `npm run dev` it shows the slot's size. [Photo sizes](#photo-sizes).
- **SEO:** titles and descriptions per page, `hreflang` alternates, share image, favicon, sitemap of every public page in both languages, robots.txt.
- **Analytics** are the shop's own (Admin → Analítica): anonymous daily counters of visits, product views, add-to-carts and checkouts (`/api/track`). No cookies and no personal data, so no cookie banner is needed.
- **Weekly visits email:** every Monday from 07:00 UTC, the last seven days (`src/lib/admin/weekly-report.ts`). Recipients are the `weekly_report` row of `settings` (`{"to": "…"}`); add `"test": true` to send one within five minutes.

## 6. The database

Cloudflare D1 (`nanudi-db`, Western Europe) through the `DB` binding and Drizzle (`getDb()` in `src/db/index.ts`). `npm run dev`, `npm run preview` and the tests use a local copy in `.wrangler/`.

- **No transactions.** D1 doesn't support `BEGIN … COMMIT`. Where rows must change together the code uses `db.batch()` (all or nothing) or a single conditional statement:
  - **Stock holds** (`reserveCart` in `src/lib/stripe.ts`): each hold is one `INSERT … SELECT … WHERE stock − holds ≥ quantity`. D1 runs writes one at a time, so two checkouts can't both take the last piece.
  - **Paid orders** (`recordCheckout` in `src/lib/orders.ts`): batch 1 creates the order and takes the stock, numbering editions; a second event for the same payment fails there on the unique payment ID and writes nothing. Batch 2 writes the items, stock history, materials and the rest.
- **100 bound values per statement:** multi-row inserts go row by row in a batch (`insertEach` in `src/db/batch.ts`); long `IN (…)` lists go in chunks or as subqueries.
- **Types:** money in **cents**, times in **milliseconds**, booleans as 0/1, JSON (translated text `{ "es": …, "en": … }`, photos, addresses) as text.
- **Backups:** D1 Time Travel restores to any minute in the last 30 days (`npx wrangler d1 time-travel restore nanudi-db --timestamp=…`).

### Migrations and starter content

1. `src/db/schema.ts` is the source of truth. After changing it, `npm run db:generate` writes a migration in `drizzle/`; commit it.
2. Wrangler applies migrations in order: locally on `npm run dev`, in production as the first step of every deploy.
3. The **seed** (`src/db/seed.ts`, `src/db/seed-data/`, `src/content/`) fills **empty** tables only, with the starter catalog, collections, blog posts and policy pages. Tables with rows are never touched, so admin edits are never undone.

Two rules, both enforced by unit tests: a migration that adds rows to a seeded table must only do it when the table already has rows (`WHERE EXISTS …`), and the row must be added to the seed too; and timestamps in `drizzle/meta/_journal.json` must always increase, with every migration file in the journal.

### Tables

| Area | Tables |
|---|---|
| Team and security | `admin_users`, `admin_sessions`, `admin_invites`, `login_attempts`, `rate_limits`, `audit_log`, `notifications`, `settings` |
| Catalog | `products`, `collections` (rule-based: by kind, theme, tag, sale, for-her, or a manual list), `materials`, `product_materials` |
| Stock | `stock_movements` (every change, with a reason), `stock_reservations` (held during checkout) |
| Orders and payments | `checkout_sessions`, `orders`, `order_items`, `order_events`, `returns`, `webhook_events` (each Stripe event handled once) |
| Bespoke | `commissions`, `commission_sketches`, `commission_messages` |
| Customers and marketing | `messages`, `message_replies`, `subscribers` (with date of consent) |
| Content | `posts`, `pages` (policies), `page_versions`, `translations` (text overrides) |
| Other | `analytics_daily`, `files` (every upload) |

## 7. Payments (Stripe)

### A purchase

```mermaid
sequenceDiagram
  autonumber
  actor B as Shopper
  participant W as /checkout page
  participant A as /api/checkout
  participant D as Database
  participant S as Stripe
  participant H as /api/stripe/webhook
  B->>W: Check out (cart from localStorage)
  W->>A: slugs, quantities, cart token, language
  A->>D: release this cart's old holds, check stock,<br/>hold limited pieces (31 min)
  A->>S: create Checkout Session (prices from the database,<br/>tax, shipping, promotion codes, expires in 31 min)
  S-->>W: client secret
  W->>S: Stripe's payment form (iframe)
  B->>S: card / PayPal / Klarna / Bizum…
  S-->>B: redirect to /thanks (cart emptied)
  S->>H: checkout.session.completed (signed)
  H->>D: once per event: re-read the session from Stripe,<br/>create the order, lower stock, number editions,<br/>use up materials, convert holds
  H->>D: notification (+ email to the team)
```

- **Prices never come from the browser.** `/api/checkout` builds the line items from the database, VAT included (`tax_behavior: "inclusive"`), and refuses sold-out or over-stock lines.
- **One-of-a-kind and limited pieces can't sell twice:** checkout holds them for 31 minutes and Stripe expires the session at the same time. The expiry event (or the daily job, as a backstop) releases the hold. A cart that reopens checkout releases its own earlier hold.
- **The thank-you page is only a message.** The webhook creates the order; it's the real confirmation.

### Checkout settings

In `src/lib/stripe.ts`, `src/lib/shipping.ts` and `src/components/checkout-view.tsx`; identical in test and live mode.

| Setting | Value |
|---|---|
| Form | Stripe's embedded form on `/checkout` (`ui_mode: "form"`, `expanded` layout), in the shopper's language, beside our order summary |
| After paying | `return_url` → `/thanks?session_id=…` (`/en/thanks` in English) |
| VAT | Stripe Tax (`automatic_tax`), prices VAT-inclusive |
| Tax codes | Watches `txcd_30060016`; straps and storage `txcd_99999999` (General – Tangible Goods); shipping `txcd_92010001` (`TAX_CODE`) |
| Shipping | Spain + EU, free tracked shipping, 6–13 business days (fee set in Ajustes → Tienda) |
| Extras | Phone number, optional gift note, promotion codes, Adaptive Pricing (shoppers in Poland, Sweden… see their own currency; you're paid in euros) |
| Dashboard label | `integration_identifier: "custom_embedded_web_0001"`, to compare this form's conversion |
| Look | `stripe` theme, teal `#40bec1`, Montserrat, 5px corners (`FORM_OPTIONS`) |
| Payment methods | Not set in code: Stripe shows what's on in the Dashboard |

### Webhook

Endpoint `/api/stripe/webhook`. Every request's signature is checked with `STRIPE_WEBHOOK_SECRET`; each event is stored in `webhook_events` and handled once; objects are re-read from Stripe rather than trusted from the event. If handling fails, the error is saved on the event and Stripe retries.

| Event | What happens |
|---|---|
| `checkout.session.completed` | Shop order created (paid, or awaiting payment for delayed methods); for commissions, the deposit or balance is recorded |
| `checkout.session.async_payment_succeeded` | Delayed payment arrived: order becomes paid |
| `checkout.session.async_payment_failed` | Order marked payment failed |
| `checkout.session.expired` | Held stock released; checkout marked expired (Marketing → Carritos abandonados) |
| `charge.refunded` | Refund recorded on the order |
| `charge.dispute.created` | Alert to the team: answer in the Stripe Dashboard before the deadline |

### Orders

```mermaid
stateDiagram-v2
  [*] --> awaiting_payment: checkout done, payment pending
  [*] --> paid: checkout done, paid
  awaiting_payment --> paid: async payment succeeded
  awaiting_payment --> payment_failed: async payment failed
  paid --> in_production: work starts (production board)
  in_production --> ready: watch finished (photo can be sent)
  ready --> shipped: tracking number added (email to customer)
  shipped --> delivered
  paid --> cancelled: cancel (stock goes back)
  in_production --> cancelled
  ready --> cancelled
  delivered --> refunded: full refund
  shipped --> refunded
  paid --> refunded
```

Cancelling is possible until the order ships. A **full** refund marks the order refunded; a partial one keeps its status. The production board has its own stages inside "in production" (Ajustes → Tienda). Orders past their due date are flagged by the daily job. Order numbers (#1001…) aren't invoice numbers.

### Bespoke commissions

A request from `/pages/bespoke` creates a commission. The customer follows it on a private page, `/bespoke/<token>` (the token is stored only as a hash, and encrypted so emails can repeat the link). Deposit and balance are paid on Stripe's hosted Checkout page.

```mermaid
stateDiagram-v2
  [*] --> new: request from the bespoke form
  new --> quoted: team sends price, deposit %, build time
  new --> declined
  quoted --> deposit_paid: customer pays deposit<br/>→ opens an order on the production board
  quoted --> declined
  deposit_paid --> sketch_sent: team uploads a sketch
  sketch_sent --> sketch_sent: customer asks for changes
  sketch_sent --> sketch_approved: customer approves
  sketch_approved --> balance_paid: customer pays the rest
  balance_paid --> shipped
```

### Discounts, refunds, receipts

- **Discount codes** are Stripe promotion codes, created in Admin → Marketing → Códigos de descuento.
- **Refunds** start from the order page (full or partial; on a full refund the pieces can go back on sale) and are confirmed by `charge.refunded`. A commission's balance payment is refunded from the Stripe Dashboard (it's a separate payment).
- **Receipts** come from Stripe (Settings → Customer emails → Successful payments), not from the site.

### VAT

Stripe only collects VAT where a **tax registration** exists in that mode. With none, every order shows €0 VAT and no error. The current scheme is Spain "small seller": Spanish VAT (21%) on every EU order, while sales to consumers in other EU countries stay under €10,000 a year. Above that, each buyer's country's VAT applies, usually through the EU One Stop Shop (OSS). The admin panel's Finanzas page and the daily job track the threshold; Stripe → Tax → Registrations also shows "Needs attention".

### Test mode

Stripe keeps test and live completely apart: separate keys, settings and data. The code is the same; the keys decide the mode.

| | Test | Live |
|---|---|---|
| Account | **nanudi sandbox** (`acct_1UkpY1Qg7m3vTBsx`) | The Nanudi account, once activated |
| Keys | `sk_test_…`, `pk_test_…` | `rk_live_…` (restricted), `pk_live_…` |
| Webhook secret | `stripe listen` locally; the test endpoint for `https://nanudi.es/api/stripe/webhook` | The live Dashboard endpoint |

| Card | Result |
|---|---|
| `4242 4242 4242 4242` | Pays |
| `4000 0025 0000 3155` | Asks for 3D Secure, then pays |
| `4000 0000 0000 0002` | Declined |

Any future expiry, CVC and postcode. Klarna, PayPal and Bizum open a Stripe test page where you approve or fail the payment. Apple Pay and Google Pay don't appear on `localhost`. Keep using test keys locally after launch; only the production Worker gets live keys.

**A test order on the live site** (while it's in test mode), done by a person: Claude doesn't type card numbers into a public site, even test ones.

1. On https://nanudi.es, add a watch to the cart and check out.
2. Email: an inbox you can read (e.g. the owner's). Card `4242 4242 4242 4242`, any future expiry and CVC, any name and Spanish address. Pay.
3. Check: the order in the panel (Pedidos) with its stock taken; **"[Nanudi] Nuevo pedido #…"** in the inboxes of the team members whose role and settings include orders; **"Pedido #… confirmado · Nanudi"** in the customer's inbox, both from `team@nanudi.es`. Claude can check the webhook, the database and the Worker's logs (`npx wrangler tail`).
4. Afterwards, refund it from the panel or leave it for the clean-up before launch (TODO.md, step 9).

A **restricted live key** needs: Checkout Sessions (write), Payment Intents and Charges (read), Refunds (write), Coupons and Promotion Codes (write), Tax Registrations (read), Account (read).

## 8. The admin panel

At `/admin`. The team signs in; shoppers have no accounts (they check out as guests).

### Sign-in

- **First account:** while there are no accounts, `/admin/setup` asks for `ADMIN_SETUP_TOKEN`, then a name, email and password. Everyone else joins by invitation (Ajustes → Equipo): a one-time link, then their own password.
- **Two-factor is compulsory** for everyone (signing in with the password asks for it): standard TOTP, so any authenticator app works. Secrets are encrypted with `ADMIN_SECRET`.
- **Google (optional):** each person connects their Google account once in Mi cuenta (it asks for their password); after that «Continuar con Google» replaces the password and the authenticator code, so that Google account should have its own two-step verification on. People are recognised by Google's permanent account id, never by email, so an account nobody connected can't get in. Setting it up: [Google Cloud](https://console.cloud.google.com/auth/clients) → Google Auth Platform → Clients → **Web application**, with the redirect address `https://nanudi.es/api/admin/google/callback` (locally `http://localhost:3000/api/admin/google/callback`); an owner pastes its id and secret in Ajustes → Equipo (the secret is stored encrypted with `ADMIN_SECRET`); until then the button is hidden. The registration is the "Nanudi Admin" project in Google Cloud. Code: `src/lib/admin/google.ts`.
- **Sessions:** a random token in the `nanudi_admin` cookie (HttpOnly, SameSite=Lax, Secure); only its SHA-256 is stored. 10 minutes between password and code, then 7 days. Signing out or disabling a person ends their sessions.
- **Passwords:** scrypt, 12 characters minimum. At most 5 failures per email or address in 15 minutes.
- **Checks:** `proxy.ts` only redirects; every admin page and action calls `requireAdmin()` or `requirePermission()` itself (`src/lib/admin/dal.ts`). Locked out of two-factor: another owner resets it in Ajustes → Equipo.

### Roles

| Permission | Propietario (owner) | Taller (workshop) | Atención (support) |
|---|:-:|:-:|:-:|
| Orders | ✅ | ✅ | ✅ |
| Refunds | ✅ | | |
| Production board, stock and materials, product photos | ✅ | ✅ | |
| Products (edit, prices) | ✅ | | |
| Commissions | ✅ | ✅ | ✅ |
| Commission quotes | ✅ | | ✅ |
| Inbox, customers, content | ✅ | | ✅ |
| Marketing, finance, analytics, settings, team | ✅ | | |

Refunds, price changes, team changes and data exports are recorded in Ajustes → Actividad. Each person's role also decides which alert emails they get.

### Sections

| Section | Address | For |
|---|---|---|
| Inicio | `/admin` | Today: what to paint, what's late, what to ship, unanswered commissions and messages, low stock; sales and the EU VAT threshold for the owner |
| Pedidos | `/admin/orders` | Orders: production stage, assignee, finished-watch photo (emailed with "listo"), tracking number (emails the customer), packing slip, refunds, notes, history |
| Producción | `/admin/production` | Drag orders between stages (arrows on a phone). Red is late, amber due within 2 days |
| Productos | `/admin/products` | Everything the shop sells; saving updates the shop at once. **Nuevo producto** starts from a picture and makes the watch's five photos; a watch's page remakes them and creates social media content. A product that never had an order can be deleted at the bottom of its page (one with orders can only be archived) |
| Colecciones | `/admin/collections` | Collections and their banners |
| Stock y materiales | `/admin/stock` | Held pieces, adjustments with a reason, materials (base watches, straps, boxes) deducted on each sale |
| Encargos | `/admin/commissions` | Quote → deposit → sketch → approval → balance → ship |
| Mensajes | `/admin/inbox` | Contact messages and replies |
| Clientes | `/admin/customers` | Everyone who bought or wrote; data export |
| Devoluciones | `/admin/returns` | Returns and refunds |
| Marketing | `/admin/marketing` | Discount codes (created in Stripe), sales, homepage, newsletter list (CSV), abandoned checkouts |

**The home page** (Marketing → Portada) is ten sections, listed in `src/lib/home-sections.ts`: slideshow, collections carousel, For Her banner, three cards, photo-and-text blocks, favorites, featured watch, statement, mosaic and the trust bar. Each can be hidden, and its texts (Spanish and English), links and photo changed; cards and blocks can be hidden one by one. Saved sections are kept in the `home-sections` settings row; sections nobody has saved follow `src/i18n/es.ts` and `en.ts`. Hiding the slideshow gives the home page a normal white header.
| Redes | `/admin/social` | Calendar of what goes out on Instagram, TikTok and Facebook. The reels and carousel made on a watch's page are kept with it and scheduled from there. It publishes directly on any number of accounts connected in **Cuentas** ([Redes](#redes-publishing-on-social-media)) |
| Contenido | `/admin/content` | Blog, policy pages (every save keeps the previous version), any text on the site |
| Analítica | `/admin/analytics` | Visits by source, product views, carts, checkouts, sales |
| Finanzas | `/admin/finance` | Monthly totals, VAT by country, the €10,000 EU threshold, CSVs for the accountant |
| Avisos | `/admin/notifications` | Everything the panel has flagged |
| Ajustes | `/admin/settings` | Store details (email, WhatsApp, social links, build time, shipping price, return days, production stages), team, **Sistema** (health of every setting and binding: all rows should be ✅), activity log |

Day-to-day content is edited here, not in code. In code: colors and fonts at the top of `src/app/globals.css`; the starter content in `src/db/seed-data/` and `src/content/` only fills an empty database.

## 9. Email

All email goes through **Cloudflare Email Service**: the `EMAIL` binding in `wrangler.jsonc`, sending from an address on nanudi.es, onboarded in Email Service → Email Sending. `CONTACT_FROM` is the sender and `CONTACT_TO` the shop's inbox (`wrangler.jsonc` → `vars`); customers' replies go to the shop's inbox. Mail to team@nanudi.es reaches the team through Cloudflare Email Routing, which forwards it to their own inboxes.

`sendMail()` (`src/lib/mail.ts`) never breaks a request: without the binding or a sender it only logs, and if Cloudflare refuses (domain not onboarded, daily limit) it logs the reason and returns `false`, so the caller can say the email wasn't sent.

| Email | To | When |
|---|---|---|
| Contact form, bespoke request | The shop (`CONTACT_TO`) | Someone writes (also saved in the panel) |
| Reply to a message | Customer | Replying in Mensajes |
| Commission quote, sketch, messages | Customer | From the commission page |
| Order confirmation: number, pieces, total, address | Customer | The order is paid (`src/lib/orders.ts`) |
| Shipping with tracking, "your watch is finished" | Customer | From the order page |
| Team invitation | New member | Ajustes → Equipo |
| Alerts: new order, payment failed, dispute, late orders, sold out, EU threshold | The team, by role | Stripe confirms, or the daily job finds one |
| Payment receipt | Customer | Sent by **Stripe** (live mode only, if receipts are on in Stripe's settings) |

**Cost:** included in Workers Paid (3,000 emails a month, then $0.35 per 1,000); emails to verified destination addresses are free.

## 10. Photos and uploads

```mermaid
flowchart LR
  pick["Admin picks a photo"] --> shrink["Browser shrinks it<br/>(JPEG, ≤ 2400 px)"]
  shrink --> up["/api/admin/upload<br/>session + permission + origin checks"]
  up --> images["Images binding: resize<br/>(products: 2000×2000 smart crop)"]
  images --> r2[("R2 nanudi-uploads<br/>&lt;purpose&gt;/&lt;id&gt;.jpg")]
  r2 --> url{"UPLOADS_PUBLIC_URL?"}
  url -- "set" --> pub["https://files.nanudi.es/…<br/>optimised by next/image"]
  url -- "not set" --> app["/files/… route<br/>shown as is"]
```

Images only, 4 MB max. Don't use the bucket's `r2.dev` address in production: it's rate-limited.

**Products have five photo slots** (`src/lib/photo-slots.ts`): 1. carousel (the main photo in listings and searches), 2. the watch, front on, 3. the background artwork on the dial, 4. on the wrist, 5. on the wrist from another angle. Upload them in Productos → Fotos (resized to 2000 × 2000). Or let the studio make all five from the dial's picture (below).

**The studio** (`src/lib/admin/studio/`) runs in the admin's browser: nothing is sent to an outside service and there is no cost per use.
- **Productos → Nuevo producto** takes a picture, shows it on the leather and the steel watch, and **Crear reloj** saves a draft with its five photos (banner 2560 × 1440, the rest 2000 × 2000). A watch's page remakes them, asking before replacing.
- **Descargar esfera para imprimir**: 4000 px PNG with markers, NANUDI and the drilling cross, tagged to print at 34 or 38 mm.
- **Contenido para redes** (a watch's page): a ZIP with two 1080 × 1920 reels with music (H.264 + AAC), a six-image carousel and the post texts, made from the watch's photos, name and price. MP4 needs H.264 encoding in the browser (Chrome, Edge); AAC falls back to a WebAssembly encoder.
- Its base photos, fonts and songs are in `public/estudio/` (licences beside them); only the admin pages load them. Where the dial and hands go on each base photo is in `bases.ts`: measure again if a photo changes. The songs are original and free to use in ads (`public/estudio/musica/LICENCIA.txt`).

### Photo sizes

Export JPG or WebP at about 80% quality; `next/image` resizes for each screen. The same table is in `src/lib/images.ts`.

| Slot | Where | Size (px) |
|---|---|---|
| `hero` | Home slideshow, full screen | 2560 × 1440 |
| `heroMobile` | Phone crop of a hero slide (optional) | 1080 × 1920 |
| `tile` | Home collection carousel | 1000 × 1000 |
| `banner` | Home "For her" banner | 2400 × 900 |
| `card` | Home feature cards | 1200 × 1500 |
| `split` | Half-width image beside text | 1600 × 975 |
| `featured` | Home featured product | 1600 × 1350 |
| `mosaic` | Mosaic tiles | 1600 × 600 |
| `collectionBanner` | Collection header strip | 2400 × 400 |
| `product` | Product photos and cards | 2000 × 2000 |
| `story` | Product story, beside text | 1600 × 970 |
| `wide` | Product story, full width | 2560 × 1440 |
| `pageBanner` | About, Contact, FAQ header | 2400 × 540 |
| `portrait` | Bespoke gallery and studio photo | 1080 × 1350 |
| `reel` | Bespoke hero video or photo | 1080 × 1920 |
| `menu` · `menuGrid` | Mega menu tiles | 800 × 400 · 640 × 360 |
| `blog` | Blog covers | 1600 × 900 |

Collection banners (Admin → Colecciones) are cropped differently in each spot (header, carousel, menu, mosaic): keep the subject centred and use at least 2400 × 1000.

## 11. The daily job

A Cron Trigger (`wrangler.jsonc`) runs at 07:00 UTC; `custom-worker.ts` turns it into `GET /api/cron/daily` with `Authorization: Bearer CRON_SECRET`. It:

1. Releases stock holds whose checkout expired without an event.
2. Flags orders past their due date.
3. Flags sold-out limited pieces.
4. Warns at 70%, 90% and 100% of the €10,000 EU distance-selling threshold.
5. Cleans up old sign-in attempts, rate-limit counters, expired sessions, and webhook events after 90 days.

### Redes: publishing on social media

A second Cron Trigger, every 5 minutes, calls `GET /api/cron/social` the same way. `src/lib/admin/direct.ts` publishes what's due on the accounts connected in Admin → Redes → Cuentas; `src/lib/admin/networks.ts` talks to each network. Publications without an account are only noted in the calendar, to publish by hand.

| Network | How | Limits |
|---|---|---|
| Instagram | Two ways in, each with its own keys: **Conectar Instagram** signs in on Instagram itself, one account at a time (Instagram API with Instagram Login, `/connect/instagram-login`); **Conectar Instagram con Facebook** uses Meta's Unified Login (`config_id`) and brings every account that login manages. Prepared 10 minutes before, published on time | Business or creator accounts, each added to the Meta app as a tester (no App Review needed). Instagram Login tokens last 60 days and are renewed by the job. A Unified Login token lasts as long as the configuration in Meta says (choose no expiry): it isn't renewed, and a rejected one marks the account «Volver a conectar» |
| Facebook | Reels and photo posts on Pages | Whoever connects the Page has a role on the Meta app, and the app is Live |
| TikTok | Sent as a draft to the person's TikTok app, where they publish it; a video's text must be pasted there | TikTok only lets audited apps publish publicly, and doesn't audit apps for one's own accounts. Up to 5 unpublished drafts a day per account; nanudi.es must be a verified domain in the TikTok app |
| TikTok through Buffer | With a Buffer API key pasted in **Cuentas** (`src/lib/admin/buffer.ts`). Handed over at its time with `shareNow`, and Buffer publishes it publicly | Buffer's free plan: one API key. Nothing waits in Buffer's queue, so its limit of 10 doesn't apply |

Each network's keys are entered in **Cuentas** (owner only). Keys and account tokens are stored encrypted with `ADMIN_SECRET`: changing it means connecting everything again. A publication whose outcome is unknown is marked as failed, never sent twice.

## 12. Security

| Area | How |
|---|---|
| Secrets | Server only (`server-only` imports); Worker secrets in production |
| Admin | Password + compulsory two-factor, or a connected Google account; hashed session tokens; permission checks on every page and action; sign-in attempts limited; audit log |
| Public API | Zod validation; rate limits per address from Cloudflare's `cf-connecting-ip` (contact 5/h, newsletter 10/h, checkout 20/10 min, analytics 300/10 min), stored hashed; hidden spam field on forms |
| Payments | Prices from the database; webhook signatures verified; events handled once; card data never touches the site |
| Headers | `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, strict referrer; admin pages `noindex` |
| Uploads | Images only, 4 MB max, re-encoded by the Images binding; only the site's own upload URLs are accepted in forms; upload requests must come from the site (Origin) |
| Data | Newsletter consent date stored; customer data export; no tracking cookies |

## 13. Hosting and deploys (Cloudflare)

On the Cloudflare account **Alealcocer08@gmail.com's Account** (`npx wrangler whoami` shows which one Wrangler uses).

| Resource | Name | Binding |
|---|---|---|
| Worker | `nanudi` (about 2.3 MiB compressed; limit 10 MiB) | |
| D1 | `nanudi-db` (the shop), `nanudi-next-tags` (cache tags) | `DB`, `NEXT_TAG_CACHE_D1` |
| R2 | `nanudi-uploads` (photos), `nanudi-next-cache` (page cache) | `UPLOADS`, `NEXT_INC_CACHE_R2_BUCKET` |
| Durable Object | `DOQueueHandler` (cache revalidation queue) | `NEXT_CACHE_DO_QUEUE` |
| Images, Email | | `IMAGES`, `EMAIL` |
| Cron Triggers | `0 7 * * *` · `*/5 * * * *` | Daily job · «Redes» |

`keep_vars: true` in `wrangler.jsonc` keeps the variables set in the dashboard when deploying.

### Deploys

**Workers Builds** deploys on every push to the production branch (`cloudflare_deploy` until it's merged, then `main`):

| Setting | Value |
|---|---|
| Build command | `npx opennextjs-cloudflare build` |
| Deploy command | `npx wrangler d1 migrations apply nanudi-db --remote && npx opennextjs-cloudflare deploy` |
| Previews Base tab (other branches) | Build command `npx opennextjs-cloudflare build`, preview command `npx opennextjs-cloudflare upload` |
| Build variables | `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` ([Settings](#3-settings)) |
| API token | Needs **D1 Edit** for the migrations |

Migrations run first, so a failing build or migration stops the deploy before new code goes live; the OpenNext deploy also creates the cache-tag table and fills the page cache. Preview versions share the live database, bucket and Stripe keys, so they never run migrations, and anything done on one lands in the real data.

**By hand:** `npm run deploy` does the same build, migrate and deploy, but only from a folder without `.env` files: OpenNext copies them into the Worker, so `scripts/check-deploy-env.mjs` refuses. Use a clean checkout with the build variables in the shell:

```sh
git worktree add --detach ../nanudi-deploy HEAD && cd ../nanudi-deploy && npm ci
NEXT_PUBLIC_SITE_URL=… NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=… npm run deploy
```

Secrets from the terminal: `npx wrangler secret put STRIPE_SECRET_KEY`.

### Working on the code

- **Next.js upgrades:** check that `@opennextjs/cloudflare` supports the new version first (its peer dependency on `next`). The adapter treats Next 16's `proxy.ts` as experimental; the smoke tests cover it.
- **What changed from Vercel** (the `main` branch until the merge): Postgres → D1, Vercel Blob → R2, `sharp` → the Images binding and the admin's browser, `vercel.json` cron → Cron Trigger, `x-forwarded-for` → `cf-connecting-ip`, Stripe's Node client → its fetch client with Web Crypto signatures.

### Cost

| Service | Price | Expected |
|---|---|---|
| Workers Paid | $5/month: 10M requests, 30M CPU-ms, D1 (5 GB, 25 billion row reads), Durable Objects | $5 |
| R2 | 10 GB free, then $0.015/GB-month, no download fees | $0 |
| Images | 5,000 unique transformations a month, then $0.50 per 1,000 | $0 at launch |
| Email Service | 3,000 emails a month included | $0 |
| **Total** | | **about $5/month** |

## 14. Tests and CI

| Suite | Command | Count | Checks |
|---|---|---|---|
| Unit | `npm test` | 144 | On real in-memory D1: migrations and seeding, stock holds (incl. racing checkouts), recording paid orders (duplicate and concurrent events, editions, oversold, pending → paid), rate limits; passwords, two-factor, Google sign-in, encryption, validation, collection rules, upload addresses |
| Smoke | `npm run test:smoke` | 27 | Over HTTP: every sitemap page in both languages, 404s, redirects, security headers, SEO files, image optimisation, admin redirects, every public API, webhook signatures, the daily job |
| Browser | `npm run test:e2e` | 15 | Chromium, desktop and phone: cart to payment page, English shop, forms; admin from first account and two-factor to a photo upload that loads on the shop, and a watch created from a picture |

```sh
npm test                              # unit tests, a few seconds
npx opennextjs-cloudflare build       # the Worker: once, and after every code change
npx playwright install chromium       # the first time
npm run test:site                     # browser tests, then smoke tests, on the same Worker
```

`scripts/test-server.mjs` makes throwaway local storage, applies the migrations, starts the built Worker with `wrangler dev` on a free port, runs the tests and stops it (its log is in `test-results/worker.log`). Your `.wrangler/` data is never touched. Browser tests run first because every local request comes from the same address, and the smoke tests' rate-limit check would block the browser test's newsletter sign-up.

The runner reads `.env.local` and fills in test values for the admin settings. With real Stripe **test** keys, checkout must open a real test session; without keys, checkout must fail politely. Never run the tests with live keys, and never point them at the live shop (`TEST_URL=…` runs them against another site): they create messages, subscribers, orders and an owner account.

**Adding tests:** unit tests in `tests/unit/*.test.ts` (`tests/unit/helpers/db.ts` gives an in-memory database, `helpers/stripe.ts` a paid Checkout Session and a Stripe stub that returns it); smoke tests in `tests/smoke/*.test.ts`, HTTP only; browser tests in `tests/e2e/*.spec.ts` (the admin tests run once, in order).

**CI** (`.github/workflows/ci.yml`) runs on every push to `main` and `cloudflare_deploy` and on pull requests: types, lint and unit tests, then the site tests against the built Worker in workerd. When a test fails, the run's artifacts include `test-report` with screenshots, a Playwright trace (`npx playwright show-trace <trace.zip>`) and the Worker's log.

## 15. When something goes wrong

| Symptom | Look at |
|---|---|
| Anything in production | Cloudflare → Workers → `nanudi` → Logs; Admin → Ajustes → Sistema |
| Checkout says it opens soon | `STRIPE_SECRET_KEY` or `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` missing (the publishable key needs a rebuild) |
| The payment form doesn't load | The publishable and secret keys are from different accounts or modes |
| Paid but no order in the panel | Stripe → Developers → Webhooks → the endpoint's deliveries; `webhook_events.error`; does `STRIPE_WEBHOOK_SECRET` match the endpoint? |
| VAT shows €0 | No tax registration in that mode, or no head office address (Stripe → Tax) |
| Apple Pay / Google Pay missing | Domain not registered in Stripe → Settings → Payment method domains, or not HTTPS |
| A payment method doesn't show | Off in that mode, or not supported for the shopper's country or currency |
| No emails arrive | Ajustes → Sistema → Email; nanudi.es onboarded in Email Sending; Cloudflare → Email Service → activity; the Worker's logs ("email not sent") |
| Uploaded photo doesn't show | The `UPLOADS` binding; `UPLOADS_PUBLIC_URL` matches the bucket's custom domain and `images.remotePatterns` in `next.config.ts` |
| Pages fail with a database error | The `DB` binding; migrations applied (`npm run db:migrate:remote`)? Cloudflare → D1 → `nanudi-db` → Metrics |
| An admin change doesn't show on the shop | The save action must call `revalidateTag` for `catalog` or `content` |
| A new page or table is missing locally | Restart `npm run dev`; still missing, delete `.next/dev/cache` |
| "Too many attempts" | Wait: 15 minutes for sign-in, up to an hour for forms |
| Everyone's two-factor stopped working | `ADMIN_SECRET` changed: put the old one back |
| Deploy fails at the migrations | Fix the migration's SQL and push again (the new code wasn't deployed). Data damage: D1 Time Travel |
