# How Nanudi works

The whole stack in one place: the website, the database, sign-in, payments, the admin panel, and how to set it all up. Diagrams are [Mermaid](https://mermaid.js.org) and render on GitHub.

Related: [GO_LIVE.md](GO_LIVE.md) (launch checklist) · [docs/stripe.md](docs/stripe.md) (payments in depth) · [docs/admin.md](docs/admin.md) (admin panel how-to) · [docs/admin-panel.md](docs/admin-panel.md) (admin panel design) · [docs/testing.md](docs/testing.md) (tests) · [docs/images.md](docs/images.md) (photo sizes) · [CLOUDFLARE_DEPLOY.md](CLOUDFLARE_DEPLOY.md) (hosting on Cloudflare)

**Contents**

1. [Overview](#1-overview)
2. [Tech stack](#2-tech-stack)
3. [Code layout](#3-code-layout)
4. [The website](#4-the-website)
5. [The database](#5-the-database)
6. [Sign-in and permissions (admin)](#6-sign-in-and-permissions-admin)
7. [Payments](#7-payments)
8. [The admin panel](#8-the-admin-panel)
9. [Email and notifications](#9-email-and-notifications)
10. [Photos and uploads](#10-photos-and-uploads)
11. [The daily job](#11-the-daily-job)
12. [Security](#12-security)
13. [Settings (environment variables)](#13-settings-environment-variables)
14. [Setup: local development](#14-setup-local-development)
15. [Setup: production](#15-setup-production)
16. [Tests and CI](#16-tests-and-ci)
17. [When something goes wrong](#17-when-something-goes-wrong)

---

## 1. Overview

Nanudi is a single Next.js app: the shop (Spanish and English), its API, and the team's admin panel all run in the same deployment. It runs on **Cloudflare Workers** (through the OpenNext adapter). Data lives in **Cloudflare D1** (SQLite). Stripe takes payments, Cloudflare Email Service sends email, and R2 stores photos uploaded in the admin panel.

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
  blob[("R2<br/>uploaded photos")]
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
  api --> images --> blob
  shopper -. "photos (files.nanudi.com)" .-> blob
  actions --> mail
  api --> mail
  cron -- "GET /api/cron/daily" --> api
```

What stays where:

| Data | Lives in | Why |
|---|---|---|
| Catalog, orders, stock, customers' messages, content, team accounts | Cloudflare D1 (`nanudi-db`) | One source of truth, edited in the admin panel |
| The cart | The shopper's browser (`localStorage`) | No account needed; prices are always recomputed on the server |
| Card details | Stripe only | The site never sees them (Stripe's iframe) |
| Uploaded photos | Cloudflare R2 (a local copy in `.wrangler/` during development) | Files don't belong in the database |
| Built-in photos (products, collections, banners) | `public/images/` in git | Shipped with the code |

## 2. Tech stack

| Layer | What | Version / notes |
|---|---|---|
| Framework | [Next.js](https://nextjs.org) App Router, Turbopack | 16.5 (read `node_modules/next/dist/docs/` before changing framework code: APIs differ from older versions) |
| UI | React, plain CSS (`src/app/globals.css`, `src/app/admin/admin.css`), Montserrat via `next/font` | React 19.3, no CSS framework |
| Language | TypeScript, strict | 6.0 |
| Database | [Cloudflare D1](https://developers.cloudflare.com/d1/) (SQLite), through [Drizzle ORM](https://orm.drizzle.team) | A local copy in `.wrangler/` for development and tests |
| Validation | [Zod](https://zod.dev) | Every API body (`src/lib/schemas.ts`) |
| Payments | [Stripe](https://stripe.com): Checkout Sessions with the embedded form, Stripe Tax, promotion codes | `stripe` 23, `@stripe/react-stripe-js` 8 |
| Email | [Cloudflare Email Service](https://developers.cloudflare.com/email-service/) (`EMAIL` binding) | `src/lib/mail.ts`; 3,000 emails a month included in Workers Paid |
| Files | [Cloudflare R2](https://developers.cloudflare.com/r2/), resized by the [Images binding](https://developers.cloudflare.com/images/transform-images/bindings/) | |
| Hosting | [Cloudflare Workers](https://developers.cloudflare.com/workers/) through [OpenNext](https://opennext.js.org/cloudflare); D1, R2, Durable Objects, Cron Triggers | Workers Paid plan ($5/month); setup in [CLOUDFLARE_DEPLOY.md](CLOUDFLARE_DEPLOY.md) |
| Tests | [Vitest](https://vitest.dev) (unit, smoke), [Playwright](https://playwright.dev) (browser) | [docs/testing.md](docs/testing.md) |
| CI | GitHub Actions | `.github/workflows/ci.yml` |

## 3. Code layout

```
src/
├── app/
│   ├── [lang]/                  The shop: every public page, in es and en
│   │   ├── layout.tsx           Header, footer, cart drawer, search, metadata
│   │   ├── page.tsx             Home
│   │   ├── products/[slug]/     Product page
│   │   ├── collections/[slug]/  Collection pages (all, anime, nature, gifts…)
│   │   ├── checkout/  thanks/   Payment page and thank-you page
│   │   ├── bespoke/[token]/     A customer's private commission page
│   │   ├── pages/  blog/  policies/  search/
│   │   └── opengraph-image.jpg  Share preview image
│   ├── admin/                   The admin panel
│   │   ├── (auth)/              Sign-in, setup, two-factor, invitations
│   │   └── (panel)/             Everything behind sign-in
│   ├── api/                     checkout · contact · newsletter · track · stripe/webhook · cron/daily · admin/*
│   ├── files/[...key]/          Uploaded photos, served from R2
│   ├── sitemap.ts  robots.ts  icon.svg  apple-icon.png
│   └── globals.css
├── components/                  Shop components (+ components/admin/)
├── content/                     Starter blog posts and policy pages (copied into the database once)
├── db/
│   ├── schema.ts                Every table
│   ├── index.ts                 getDb(): the D1 binding, seeded on first use
│   ├── batch.ts                 Batches and chunks (D1: no transactions, 100 values per statement)
│   ├── seed.ts  seed-data/      Starter catalog
├── i18n/                        es.ts, en.ts dictionaries; config
├── lib/                         Server and shared logic (catalog, cart, stripe, orders, mail, rate limits…)
│   └── admin/                   Sessions, permissions, crypto, storage, notifications, metrics
└── proxy.ts                     Runs before every page: languages, admin redirect
drizzle/                         SQL migrations + journal
scripts/                         test-server.mjs, embed-mockup-photos.mjs
wrangler.jsonc                   The Worker: bindings (D1, R2, Images), Cron Trigger
open-next.config.ts              Next's cache on Cloudflare (R2, D1, Durable Object)
custom-worker.ts                 OpenNext's Worker + the daily Cron Trigger
cloudflare-env.d.ts              Binding types (`npm run cf-typegen`)
tests/                           unit/ smoke/ e2e/
public/images/                   Built-in photos
```

## 4. The website

### 4.1 Pages

| Address (Spanish · English) | What | Source |
|---|---|---|
| `/` · `/en` | Home: slideshow, collections, picks | `src/app/[lang]/page.tsx` |
| `/collections/<slug>` | A collection, with filters (`all` lists everything) | `collections/[slug]` |
| `/products/<slug>` | Product: gallery, price, add to cart, straps to match | `products/[slug]` |
| `/search` | Search results (also a search popup in the header) | `search/` |
| `/checkout` | Payment page with Stripe's form | `checkout/`, `components/checkout-view.tsx` |
| `/thanks` | After payment; empties the cart | `thanks/` |
| `/pages/about` · `/pages/bespoke` · `/pages/contact` · `/pages/faq` | About, commission request form, contact form, FAQ | `pages/*` |
| `/blog`, `/blog/<slug>` | Blog | `blog/` |
| `/policies/<slug>` | Shipping, returns, terms, privacy, Aviso legal | `policies/[slug]` |
| `/bespoke/<token>` | A customer's private commission page (quote, deposit, sketch, messages) | `bespoke/[token]` |
| `/files/<key>` | Photos uploaded in the admin panel, from R2 | `app/files/[...key]` |
| `/sitemap.xml`, `/robots.txt` | For search engines (admin, API, checkout, thanks and private pages excluded) | `app/sitemap.ts`, `app/robots.ts` |
| Anything else | Styled 404 in the right language | `[...rest]`, `not-found.tsx` |

### 4.2 Languages

Spanish is the default and has no prefix; English lives under `/en`. All pages are in `src/app/[lang]/`, and `src/proxy.ts` maps addresses onto that folder:

```mermaid
flowchart TD
  req["Request"] --> isAdmin{"/admin…?"}
  isAdmin -- yes --> session{"Session cookie?"}
  session -- "no (and not login/setup/invite)" --> login["Redirect to /admin/login"]
  session -- yes --> adminPage["Admin page<br/>+ X-Robots-Tag: noindex"]
  isAdmin -- no --> isEs{"/es/…?"}
  isEs -- yes --> redirect["308 to the address<br/>without /es"]
  isEs -- no --> isEn{"/en/…?"}
  isEn -- yes --> en["Served as is (lang = en)"]
  isEn -- no --> rewrite["Rewritten internally to /es/…<br/>(the address bar doesn't change)"]
```

The proxy skips `/api`, Next's own files and anything with a file extension (images, icons, sitemap). Interface text comes from `src/i18n/es.ts` and `en.ts`; the team can override any text in Admin → Contenido → Textos (stored in the `translations` table).

### 4.3 Rendering and caching

Pages are rendered on the server for every request (`dynamic = "force-dynamic"`), but the slow part, reading the catalog and content from the database, is cached with `unstable_cache` under two tags: `catalog` and `content`. Saving in the admin panel clears the right tag, so the shop shows the change on the next request.

```mermaid
sequenceDiagram
  participant V as Visitor
  participant P as Shop page
  participant C as Cache (catalog / content)
  participant D as D1
  participant A as Admin
  V->>P: GET /products/sora
  P->>C: getCatalog()
  alt cached
    C-->>P: catalog
  else first time, or after a save
    C->>D: published products + collections
    D-->>C: rows
    C-->>P: catalog
  end
  P-->>V: HTML
  A->>D: save product (server action)
  A->>C: revalidateTag("catalog")
  Note over C: next visitor gets the new data
```

The catalog is also sent to the browser once (`CatalogProvider`), so the cart, search popup and filters work without more requests.

### 4.4 Cart

The cart is client-side (`src/lib/cart.ts`), saved in `localStorage` with a random **cart token**. The browser only ever sends product slugs, quantities and the token; prices, stock and tax are always worked out on the server from the database. The token lets a new checkout release the stock this cart was holding from an earlier one.

### 4.5 Images, SEO and analytics

- **Photos** go through `next/image` (`components/media.tsx`): resized, converted to WebP/AVIF and cached. Uploaded photos come from R2: at `files.nanudi.com` in production (allowed in `next.config.ts`, `images.remotePatterns`), or at the app's own `/files/…` route, which are shown as they are because they're already resized. Without a photo, a drawn placeholder of the watch is shown.
- **SEO:** per-page titles and descriptions, `hreflang` alternates, a share image, favicon, sitemap of every public page in both languages, robots.txt.
- **Analytics** are the shop's own (Admin → Analítica): anonymous daily counters of visits, product views, add-to-carts and checkouts (`/api/track` → `analytics_daily`). No cookies and no personal data, so no cookie banner is needed for them.

## 5. The database

### 5.1 Engine and access

```mermaid
flowchart LR
  code["App code<br/>getDb()"] --> drizzle["Drizzle ORM<br/>schema.ts"]
  drizzle -->|"on Cloudflare"| d1[("D1 nanudi-db<br/>Western Europe")]
  drizzle -->|"npm run dev / preview / tests"| local[("Local copy of D1<br/>.wrangler/")]
```

- **Everywhere:** Cloudflare D1, through the `DB` binding (`getDb()` in `src/db/index.ts`). `npm run dev` gets a local copy of the binding through OpenNext's dev setup; its data lives in `.wrangler/` (delete it to start over).
- **No transactions.** D1 doesn't support `BEGIN … COMMIT`. Where several rows must change together, the code uses `db.batch()` (one round trip, all or nothing) or a single conditional statement:
  - **Stock holds** (`reserveCart` in `src/lib/stripe.ts`): each hold is one `INSERT … SELECT … WHERE stock − holds ≥ quantity`. D1 runs writes one at a time, so two checkouts can't both take the last piece.
  - **Paid orders** (`recordCheckout` in `src/lib/orders.ts`): batch 1 creates the order and takes the stock, numbering editions; a second event for the same payment fails there on the unique payment ID, and nothing is written. Batch 2 writes the items, stock history, materials and the rest.
- **100 bound values per statement.** Multi-row inserts go row by row in a batch (`insertEach` in `src/db/batch.ts`), long `IN (…)` lists in chunks or as subqueries.
- **Types:** money in **cents** (integers), times as **milliseconds** (Date in the code), booleans as 0/1, JSON (translated text `{ "es": …, "en": … }`, photos, addresses) as text.
- **Backups:** D1 Time Travel restores the database to any minute in the last 30 days (`npx wrangler d1 time-travel restore nanudi-db --timestamp=…`).

### 5.2 Migrations and starter content

1. `src/db/schema.ts` is the source of truth. After changing it, `npm run db:generate` writes a migration in `drizzle/`.
2. Wrangler applies migrations in order: `npm run db:migrate` locally (also run by `npm run dev`), `npm run db:migrate:remote` for production (part of `npm run deploy` and the Workers Builds deploy command).
3. Then the **seed** (`src/db/seed.ts`) fills **empty** tables only, with the starter catalog, collections, blog posts and policy pages. Tables with rows are never touched, so admin edits are never undone.

Two rules, both enforced by unit tests:

- A migration that adds rows to a seeded table (products, collections, posts, pages) must only do it when the table already has rows (`WHERE EXISTS …`), and the row must be added to the seed as well. Otherwise a new database would skip its whole starter catalog.
- Migration timestamps in `drizzle/meta/_journal.json` must always increase, and every migration file must be in the journal: never hand-edit `when` backwards.

### 5.3 Tables

```mermaid
erDiagram
  ADMIN_USERS ||--o{ ADMIN_SESSIONS : "signs in with"
  ADMIN_USERS ||--o{ ADMIN_INVITES : invites
  ADMIN_USERS ||--o{ AUDIT_LOG : "acts in"
  ADMIN_USERS ||--o{ NOTIFICATIONS : receives
  PRODUCTS ||--o{ PRODUCT_MATERIALS : uses
  MATERIALS ||--o{ PRODUCT_MATERIALS : "used by"
  PRODUCTS ||--o{ STOCK_MOVEMENTS : "stock history (by slug)"
  PRODUCTS ||--o{ STOCK_RESERVATIONS : "held for checkouts (by slug)"
  CHECKOUT_SESSIONS ||--o{ STOCK_RESERVATIONS : holds
  CHECKOUT_SESSIONS ||--o| ORDERS : "becomes"
  ORDERS ||--|{ ORDER_ITEMS : contains
  ORDERS ||--o{ ORDER_EVENTS : timeline
  ORDERS ||--o{ RETURNS : "may have"
  COMMISSIONS ||--o| ORDERS : "deposit opens"
  COMMISSIONS ||--o{ COMMISSION_SKETCHES : sketches
  COMMISSIONS ||--o{ COMMISSION_MESSAGES : messages
  MESSAGES ||--o{ MESSAGE_REPLIES : replies
  PAGES ||--o{ PAGE_VERSIONS : history

  ADMIN_USERS {
    int id PK
    text email UK
    text role "owner | workshop | support"
    text password_hash "scrypt"
    text totp_secret "AES-256-GCM"
    bool totp_enabled
  }
  PRODUCTS {
    int id PK
    text slug UK
    text kind "watch | strap | storage"
    int price_cents
    int stock "null = made to order"
    text photos "JSON: url, slot, alt"
    text status "draft | published | archived"
  }
  ORDERS {
    int id PK
    text kind "shop | commission"
    text stripe_session_id UK
    text status
    text production_stage
    int total "cents"
    text shipping_address "JSON"
  }
  ORDER_ITEMS {
    int order_id FK
    text product_slug
    int quantity
    int unit_amount
  }
  STOCK_RESERVATIONS {
    text cart_token
    text checkout_session_id
    text product_slug
    text status "held | converted | released"
    integer expires_at "ms"
  }
  COMMISSIONS {
    int id PK
    text token_hash UK "private link"
    text status
    text quote "JSON"
    int order_id
  }
```

All tables, by area:

| Area | Tables |
|---|---|
| Team and security | `admin_users`, `admin_sessions`, `admin_invites`, `login_attempts`, `rate_limits`, `audit_log`, `notifications`, `settings` (store settings, key/value) |
| Catalog | `products`, `collections` (rule-based: by kind, theme, tag, sale, for-her, or a manual list), `materials`, `product_materials` |
| Stock | `stock_movements` (every change, with a reason), `stock_reservations` (held during checkout) |
| Orders and payments | `checkout_sessions`, `orders`, `order_items`, `order_events`, `returns`, `webhook_events` (each Stripe event handled once) |
| Bespoke | `commissions`, `commission_sketches`, `commission_messages` |
| Customers and marketing | `messages`, `message_replies`, `subscribers` (with date of consent) |
| Content | `posts`, `pages` (policies), `page_versions`, `translations` (text overrides) |
| Other | `analytics_daily`, `files` (every upload) |

## 6. Sign-in and permissions (admin)

Shoppers don't have accounts: they check out as guests, and Stripe collects their details. Sign-in exists only for the team, at `/admin`.

### 6.1 First account and sign-in

```mermaid
sequenceDiagram
  autonumber
  actor O as Owner
  participant S as /admin/setup
  participant F as /admin/2fa
  participant L as /admin/login
  participant D as Database
  Note over O,D: Once, while there are no accounts
  O->>S: setup token (ADMIN_SETUP_TOKEN), name, email, password
  S->>D: create owner (password hashed with scrypt)
  S-->>O: session cookie, stage "password"
  O->>F: open
  F->>D: store a new authenticator secret (encrypted)
  F-->>O: QR code
  O->>F: 6-digit code from the app
  F->>D: two-factor on
  F-->>O: new session, stage "full" → /admin
  Note over O,D: Every later sign-in
  O->>L: email + password
  L->>D: check (max 5 failures per email or address in 15 min)
  L-->>O: stage "password" (10 minutes)
  O->>L: authenticator code
  L-->>O: stage "full" (7 days) → /admin
```

- **Sessions:** a random token in the `nanudi_admin` cookie (HttpOnly, SameSite=Lax, Secure in production); only its SHA-256 is stored (`admin_sessions`). Signing out, or disabling a person, ends their sessions.
- **Passwords:** scrypt (N=2¹⁵) with a random salt; 12 characters minimum.
- **Two-factor:** compulsory for everyone. Standard TOTP (6 digits, 30 s, SHA-1), which works with any authenticator app. Secrets are encrypted with AES-256-GCM using `ADMIN_SECRET`, so **never change `ADMIN_SECRET`** after people have set up two-factor.
- **Team members** join by invitation (Ajustes → Equipo): a one-time link, then their own password and two-factor.
- **Checks:** `proxy.ts` sends visitors without a cookie to sign-in, but that's only a shortcut: every admin page and action calls `requireAdmin()` or `requirePermission()` itself (`src/lib/admin/dal.ts`). Uploads also check the request comes from the site itself (Origin header).

### 6.2 Roles

| Permission | Owner | Taller (workshop) | Atención (support) |
|---|:-:|:-:|:-:|
| Orders | ✅ | ✅ | ✅ |
| Refunds | ✅ | | |
| Production board | ✅ | ✅ | |
| Stock and materials | ✅ | ✅ | |
| Products (edit) | ✅ | | |
| Product photos | ✅ | ✅ | |
| Commissions | ✅ | ✅ | ✅ |
| Commission quotes | ✅ | | ✅ |
| Inbox, customers, content | ✅ | | ✅ |
| Marketing, finance, analytics, settings, team | ✅ | | |

## 7. Payments

### 7.1 A shop purchase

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
  A->>D: lock products, release this cart's old holds,<br/>check stock, hold limited pieces (31 min)
  A->>S: create Checkout Session (prices from the database,<br/>tax, shipping, promotion codes, expires in 31 min)
  S-->>A: client secret
  A-->>W: client secret
  W->>S: Stripe's payment form (iframe)
  B->>S: card / PayPal / Klarna / Bizum…
  S-->>B: redirect to /thanks (cart emptied)
  S->>H: checkout.session.completed (signed)
  H->>D: once per event: read the session fresh from Stripe,<br/>create the order + items, lower stock, number editions,<br/>use up materials, convert holds, mark checkout complete
  H->>D: notification (+ email to the team)
```

Key points:

- **Prices are never taken from the browser.** `/api/checkout` builds the line items from the database (`price_data`), with VAT included (`tax_behavior: inclusive`) and the product's Stripe Tax code.
- **One-of-a-kind and limited pieces can't sell twice:** checkout locks the products, counts what's already held, and holds the pieces for 31 minutes. Stripe expires the session at the same time, and the expiry event (or the daily job, as a backstop) releases the hold.
- **The thank-you page is only a message.** The order is created by the webhook, which is the real confirmation.
- **The form** is Stripe's embedded Checkout form (`ui_mode: "form"`), in the shopper's language, with shipping address, phone, an optional gift note, promotion codes and Adaptive Pricing. Free tracked shipping to Spain and the EU by default (`src/lib/shipping.ts`, fee set in Ajustes → Tienda).
- **Tax:** Stripe Tax (`automatic_tax`) works out VAT from the address. It only charges where a registration is added in Stripe: see [docs/stripe.md](docs/stripe.md).

### 7.2 Webhook events

Endpoint: `/api/stripe/webhook`. Every request's signature is verified with `STRIPE_WEBHOOK_SECRET`; each event is stored in `webhook_events` and handled once (duplicates are answered but ignored); objects are re-read from Stripe rather than trusted from the event.

| Event | What happens |
|---|---|
| `checkout.session.completed` | Shop order created (paid, or awaiting payment for delayed methods); for commissions, the deposit or balance is recorded |
| `checkout.session.async_payment_succeeded` | Delayed payment (e.g. bank-based) arrived: order becomes paid |
| `checkout.session.async_payment_failed` | Order marked payment failed |
| `checkout.session.expired` | Held stock released; checkout marked expired (Marketing → Carritos abandonados) |
| `charge.refunded` | Refund recorded on the order (refunds are started from the order page) |
| `charge.dispute.created` | Alert to the team: answer in the Stripe Dashboard before the deadline |

If handling fails, the error is saved on the event and Stripe retries later.

### 7.3 Order lifecycle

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

Cancelling is possible until the order ships; a **full** refund (from any paid stage) marks it refunded, and a partial one keeps its status. The production board (Admin → Producción) has its own stages inside "in production", set in Ajustes → Tienda. Orders past their due date (build days from settings) are flagged by the daily job.

### 7.4 Bespoke commissions

A request from `/pages/bespoke` creates a commission. The customer follows it on a private page, `/bespoke/<token>` (the token is stored only as a hash, and encrypted so emails can repeat the link). Deposit and balance are paid on Stripe's hosted Checkout page.

```mermaid
stateDiagram-v2
  [*] --> new: request from the bespoke form
  new --> quoted: team sends price, deposit %, build time
  new --> declined
  quoted --> deposit_paid: customer pays deposit (Stripe)<br/>→ opens an order on the production board
  quoted --> declined
  deposit_paid --> sketch_sent: team uploads a sketch
  sketch_sent --> sketch_sent: customer asks for changes, new sketch
  sketch_sent --> sketch_approved: customer approves
  sketch_approved --> balance_paid: customer pays the rest (Stripe)
  balance_paid --> shipped
```

### 7.5 Discounts and refunds

- **Discount codes** are Stripe promotion codes, created in Admin → Marketing → Códigos de descuento; shoppers enter them in the payment form.
- **Refunds** start from the order page (full or partial; on a full refund the pieces can go back on sale) and are confirmed by the `charge.refunded` webhook. A commission's balance payment is refunded from the Stripe Dashboard (it's a separate payment).
- **Receipts** come from Stripe (turn on Settings → Customer emails in Stripe).

## 8. The admin panel

| Section | Address | For | Permission |
|---|---|---|---|
| Inicio | `/admin` | Today: new orders, late orders, messages, stock alerts | everyone |
| Pedidos | `/admin/orders` | Orders, timeline, tracking, refunds, packing slip | orders |
| Producción | `/admin/production` | Board of watches being painted, finished-watch photo | production |
| Productos | `/admin/products` | Products, five photo slots, mockups, home slideshow picks | products / photos |
| Colecciones | `/admin/collections` | Collections and banners | products |
| Stock y materiales | `/admin/stock` | Stock changes, base watches, straps, boxes | stock |
| Encargos | `/admin/commissions` | Bespoke: quotes, sketches, messages, payments | commissions |
| Mensajes | `/admin/inbox` | Contact form messages and replies | inbox |
| Clientes | `/admin/customers` | Everyone who bought or wrote; data export | customers |
| Devoluciones | `/admin/returns` | Returns and refunds | orders |
| Marketing | `/admin/marketing` | Discount codes, newsletter list, home page, abandoned checkouts, sales | marketing |
| Contenido | `/admin/content` | Blog, legal pages (with history), site texts | content |
| Analítica | `/admin/analytics` | Visits, views, carts, checkouts, sources | analytics |
| Finanzas | `/admin/finance` | Sales, VAT, fees, EU distance-selling threshold; CSV for the accountant | finance |
| Avisos | `/admin/notifications` | Everything the panel has flagged | everyone |
| Ajustes | `/admin/settings` | Store details, team, system health, activity log | settings / team |

What each area does and why: [docs/admin-panel.md](docs/admin-panel.md). Every change is recorded in `audit_log` (Ajustes → Actividad).

## 9. Email and notifications

All email goes through **Cloudflare Email Service**: the `EMAIL` binding in `wrangler.jsonc`, sending from an address on nanudi.com once the domain is onboarded (Email Service → Email Sending, which needs nanudi.com's DNS on Cloudflare). The sender (`CONTACT_FROM`, `Nanudi <hola@nanudi.com>`) and the shop's inbox (`CONTACT_TO`, `team@nanudi.com`) are plain variables in `wrangler.jsonc`; customers' replies go to the shop's inbox. Locally the binding only simulates sending: the email appears in the terminal. Without the binding or a sender, emails are only logged (`src/lib/mail.ts`).

| Email | To | Sent when |
|---|---|---|
| Contact / bespoke form | Shop (`CONTACT_TO`) | A form is sent (also saved in the panel) |
| Reply to a message | Customer | Replying in Mensajes |
| Commission quote, sketch, messages | Customer | From the commission page |
| Shipping with tracking, "your watch is finished" | Customer | From the order page |
| Team invitation | New member | Ajustes → Equipo |
| Alerts (new order, dispute, late orders, sold out, EU threshold) | Team, by role | `notify()` → panel notification + email |
| Payment receipt | Customer | Sent by **Stripe**, not the site |

## 10. Photos and uploads

```mermaid
flowchart LR
  pick["Admin picks a photo"] --> shrink["Browser shrinks it<br/>(JPEG, ≤ 2400 px)"]
  shrink --> up["/api/admin/upload<br/>session + permission + origin checks"]
  up --> images["Images binding: resize<br/>(products: 2000×2000 smart crop), JPEG"]
  images --> r2[("R2 bucket<br/>&lt;purpose&gt;/&lt;id&gt;.jpg")]
  r2 --> files["files table"]
  files --> url{"UPLOADS_PUBLIC_URL?"}
  url -- "set (production)" --> pub["https://files.nanudi.com/…<br/>optimised by next/image"]
  url -- "not set (local)" --> app["/files/… route<br/>shown as is"]
```

Products have five photo slots (carousel banner, watch, artwork, on the wrist, second angle: `src/lib/photo-slots.ts`). Mockups (an artwork placed in a base watch photo) are drawn in the admin's browser on a `<canvas>` (`src/lib/admin/mockup.ts`), then uploaded like any photo; the base photos from `assets/mockups/` are embedded in the app and served to signed-in admins only (`node scripts/embed-mockup-photos.mjs` after changing one). Sizes: [docs/images.md](docs/images.md).

## 11. The daily job

A Cron Trigger (`wrangler.jsonc`) runs every day at 07:00 UTC; `custom-worker.ts` turns it into `GET /api/cron/daily` with `Authorization: Bearer CRON_SECRET`. It:

1. Releases stock holds whose checkout expired without an event.
2. Flags orders past their due date.
3. Flags sold-out limited pieces.
4. Warns at 70 %, 90 % and 100 % of the €10,000 EU distance-selling threshold (VAT).
5. Cleans up: old sign-in attempts and rate-limit counters, expired sessions, processed webhook events after 90 days.

## 12. Security

| Area | How |
|---|---|
| Secrets | Only on the server (`server-only` imports make the build fail if browser code imports them) |
| Admin | Password + compulsory two-factor; hashed session tokens; per-page permission checks; sign-in attempts limited; audit log |
| Public API | Zod validation; rate limits per address (from Cloudflare's `cf-connecting-ip`, which visitors can't fake) (contact 5/h, newsletter 10/h, checkout 20/10 min, analytics 300/10 min) stored hashed in `rate_limits`; hidden spam field on forms |
| Payments | Prices from the database; webhook signatures verified; events handled once; card data never touches the site |
| Headers | `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff`, strict referrer; admin pages `noindex` |
| Uploads | Images only, 4 MB max, re-encoded by the Images binding; only the site's own upload URLs are accepted in forms |
| Data | Newsletter consent date stored; customer data export (Clientes); no tracking cookies |

## 13. Settings (environment variables)

Locally in `.env.local` (copy `.env.example`); in production in Cloudflare → Workers → nanudi → Settings, as **build variables** (marked [build]) or **runtime variables and secrets** ([CLOUDFLARE_DEPLOY.md](CLOUDFLARE_DEPLOY.md), D2). Git ignores every `.env*` and `.dev.vars` file except the examples. The Cloudflare resources themselves (D1, R2, Images) are **bindings** in `wrangler.jsonc`, not variables.

| Variable | Needed for | Local | Production |
|---|---|---|---|
| `NEXT_PUBLIC_SITE_URL` [build] | Stripe return links, sitemap, share previews | `http://localhost:3000` | `https://nanudi.com` |
| `STRIPE_SECRET_KEY` | Checkout, refunds, codes | `sk_test_…` | restricted live key `rk_live_…` |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` [build] | Payment form | `pk_test_…` | `pk_live_…` |
| `STRIPE_WEBHOOK_SECRET` | Webhook | from `stripe listen` | from the Dashboard endpoint |
| `ADMIN_SECRET` | Encrypting two-factor secrets and commission links | 32+ random chars | 32+ random chars, **never change** |
| `ADMIN_SETUP_TOKEN` | Creating the first owner | any 16+ chars | 16+ random chars |
| `CRON_SECRET` | Daily job | any | random (the Cron Trigger sends it) |
| `UPLOADS_PUBLIC_URL` | Address of uploaded photos | empty (served at `/files/…`) | `https://files.nanudi.com` |
| `CONTACT_TO` | The shop's inbox (forms, customers' replies) | `wrangler.jsonc` → `vars` | `team@nanudi.com` |
| `CONTACT_FROM` | Sender of every email | `wrangler.jsonc` → `vars` | `Nanudi <hola@nanudi.com>` |

Generate a random value: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.

## 14. Setup: local development

**Needs:** Node.js 22 (`.nvmrc`; 20.9 minimum), npm, git. Optional: the [Stripe CLI](https://docs.stripe.com/stripe-cli) for payments.

1. **Get the code and install**
   ```sh
   git clone git@github.com:salcocer/art-watch-store.git
   cd art-watch-store
   npm install
   ```
2. **Settings:** `cp .env.example .env.local`, then set at least `ADMIN_SECRET` (32+ characters), `ADMIN_SETUP_TOKEN` and `CRON_SECRET`.
3. **Run:** `npm run dev` → http://localhost:3000 (Spanish) and http://localhost:3000/en. `npm run dev` first applies the database migrations to the local D1 copy in `.wrangler/`; the first page load fills in the starter catalog. Uploads and other Cloudflare bindings (R2, Images) work locally too: their data lives in `.wrangler/`.
4. **Admin:** open http://localhost:3000/admin → setup form (your `ADMIN_SETUP_TOKEN`, name, email, 12+ character password) → scan the QR code with an authenticator app → type the code.
5. **Payments (optional):** add Stripe **test** keys (`STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`), then forward the webhook and put the `whsec_…` it prints in `STRIPE_WEBHOOK_SECRET`:
   ```sh
   stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,charge.dispute.created --forward-to localhost:3000/api/stripe/webhook
   ```
   Restart `npm run dev`, then pay with `4242 4242 4242 4242` (any future date, any CVC). The order appears in Admin → Pedidos.
6. **Email:** nothing to set: `npm run dev` simulates sending and prints each email in the terminal.

Useful commands:

| Command | What |
|---|---|
| `npm run dev` | Development server |
| `npm run preview` | Build the Worker and run it in Cloudflare's local runtime (port 8787) |
| `npm run deploy` | Build and deploy to Cloudflare (normally done by Workers Builds on push) |
| `npm run typecheck` · `npm run lint` | Type and lint checks |
| `npm test` | Unit tests |
| `npm run test:site` | Browser + smoke tests against the built Worker, on empty local storage ([docs/testing.md](docs/testing.md)) |
| `npm run cf-typegen` | Regenerate binding types after changing `wrangler.jsonc` |
| `npm run db:generate` | New migration after editing `schema.ts` |
| `npm run db:migrate` · `npm run db:migrate:remote` | Apply migrations to the local D1 copy · to production |

**Start over:** stop the dev server and delete `.wrangler/` (local database and uploads). **After pulling new migrations**, restart `npm run dev` (or run `npm run db:migrate`). Only one `next dev` can run per folder.

## 15. Setup: production

Production runs on **Cloudflare Workers** with D1, R2, the Images binding and Email Service. The step-by-step guide with commands is [CLOUDFLARE_DEPLOY.md](CLOUDFLARE_DEPLOY.md); the full launch checklist is [GO_LIVE.md](GO_LIVE.md). In short:

```mermaid
flowchart TD
  a["1. Cloudflare account<br/>Workers Paid ($5/month)"] --> b["2. nanudi.com on Cloudflare"]
  b --> c["3. D1 databases<br/>(done)"]
  c --> d["4. R2 buckets (uploads → files.nanudi.com,<br/>page cache) + D1 for cache tags"]
  d --> e["5. IDs in wrangler.jsonc"]
  e --> f["6. Workers Builds from GitHub:<br/>build variables + secrets"]
  f --> g["7. Deploy<br/>D1 migrations, then the Worker"]
  g --> h["8. /admin: owner account + two-factor"]
  h --> i["9. Stripe live: keys, webhook (6 events),<br/>tax registration, payment methods, domain"]
  i --> j["10. Real purchase + refund,<br/>Ajustes → Sistema all ✅"]
```

Every push to `main` deploys. The deploy builds the Worker, applies the D1 migrations, then deploys, so a failing build or migration stops it before the new code goes live.

## 16. Tests and CI

| Suite | Command | Count | Covers |
|---|---|---|---|
| Unit | `npm test` | 62 | On real local D1: migrations and seeding, stock holds (incl. 10 racing checkouts), recording paid orders (duplicate and concurrent events, editions, oversold, pending → paid), rate limits (incl. Cloudflare's address header); plus passwords, two-factor, encryption, validation, collection rules, upload addresses vs `next/image` |
| Smoke | `npm run test:smoke` | 27 | Every sitemap page in both languages, headers, SEO files, image optimisation, every public API, signed webhooks, the daily job |
| Browser | `npm run test:e2e` | 15 | Cart to payment page (desktop and phone), English shop, forms; admin from first account and two-factor to a photo upload that loads on the shop, and a mockup drawn in the browser |

GitHub Actions runs all three on every push: the site tests against the built Worker in Cloudflare's local runtime (workerd), on empty local copies of D1 and R2. Details: [docs/testing.md](docs/testing.md).

## 17. When something goes wrong

| Symptom | Look at |
|---|---|
| Anything in production | Cloudflare → Workers → nanudi → Logs; Admin → Ajustes → Sistema (every row should be ✅) |
| Paid but no order in the panel | Stripe → Developers → Webhooks → the endpoint's recent deliveries; `webhook_events.error` in the database; is `STRIPE_WEBHOOK_SECRET` the endpoint's secret? |
| VAT shows €0 | Stripe → Tax → Registrations ([docs/stripe.md](docs/stripe.md)) |
| Apple Pay / Google Pay missing | Stripe → Settings → Payment method domains |
| No emails arrive | Ajustes → Sistema → Email; nanudi.com onboarded in Email Service → Email Sending; Cloudflare → Email Service → activity log |
| Uploaded photo doesn't show on the shop | The `UPLOADS` binding and bucket; `UPLOADS_PUBLIC_URL` matches the bucket's custom domain, and `images.remotePatterns` in `next.config.ts` allows it |
| Pages fail with a database error | The `DB` binding in `wrangler.jsonc`; were the migrations applied (`npm run db:migrate:remote`)? Cloudflare → D1 → nanudi-db → Metrics |
| An admin change doesn't show on the shop | The save action must call `revalidateTag` for `catalog` or `content` |
| A new page or table is missing locally | Restart `npm run dev` (migrations run on first connection). Still missing: delete `.next/dev/cache` (cached content) |
| "Too many attempts" | Rate limits: wait (15 min for sign-in, up to an hour for forms) |
| Locked out of two-factor | Another owner resets it in Ajustes → Equipo; if `ADMIN_SECRET` changed, everyone sets up two-factor again |
| Deploy fails at the D1 migrations | The migration's SQL; fix and push again (the new code wasn't deployed). To undo data damage: D1 Time Travel |
