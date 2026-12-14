# Nanudi

The online store for Nanudi: hand-painted anime watches, limited editions, one-of-one pieces and bespoke commissions. Spanish by default, with English under `/en`.

It's a **Next.js** site that is also its own backend, with **Stripe Checkout** for payments, the same setup as [casio-mod-website](https://github.com/salcocer/casio-mod-website). The layout and design follow the structure of a reference watch store: Montserrat type, navy and teal on cream, a full-screen slideshow, square product cards, a mosaic of collections and a sticky product buy box. All text and drawings are Nanudi's own.

The site runs before any keys are set up: the cart works, checkout says it opens soon, and the forms point people to the email address.

## Stack

| Layer | Technology | Where | What it does |
| --- | --- | --- | --- |
| Website and backend | Next.js 16 (App Router), React 19 | `src/app` | Pages, plus API routes that act as the backend |
| Languages | `[lang]` route + `src/proxy.ts` | `src/i18n` | Spanish at `/`, English at `/en`; all text lives in `es.ts` and `en.ts` |
| Payments | Stripe Checkout and webhooks | `src/lib/stripe.ts` | Stripe's hosted payment page in the shopper's language, and a webhook that confirms paid orders |
| Forms | Resend (optional) | `src/lib/mail.ts` | Contact, bespoke and newsletter forms email you |
| Database | Postgres + Drizzle | `src/db/` | Products, collections, orders, stock, commissions, content; edited in `/admin` |
| Cart | `useSyncExternalStore` + `localStorage` | `src/lib/cart.ts` | Lives in the browser, survives reloads; also remembers recently viewed products |
| Hosting | Cloudflare Workers | OpenNext | Runs the site and its API routes ([CLOUDFLARE_DEPLOY.md](CLOUDFLARE_DEPLOY.md)) |
| Tooling | ESLint, TypeScript 6, GitHub Actions, Node 22 | `.github/workflows/ci.yml` | Type-check, lint and build on every pull request and push to `main` |

## Pages

| Route | What it is |
| --- | --- |
| `/` | Slideshow, collection carousel, For Her banner, three feature cards, three image-and-text sections, favourites carousel, featured product, brand statement, mosaic, trust boxes |
| `/collections/[slug]` | Header strip, filters (collection, type, availability, price), sort, five-column grid, pagination, mosaic. Slugs: `all`, `shonen`, `shojo`, `mecha`, `kawaii`, `minimal`, `unique-pieces`, `limited-edition`, `for-her`, `gifts`, `accessories`, `straps`, `storage` |
| `/products/[slug]` | Two-column photo gallery (swipe carousel on phones), sticky buy box with "Complete your set" straps, help and feature cards, details accordions, product story, related carousel |
| `/pages/bespoke` | Big headline and reel, "for you or your team" paths, a gallery that scrolls sideways as you scroll down, studio steps, commission form |
| `/pages/about`, `/pages/contact`, `/pages/faq` | Page header image, intro, then the page's sections |
| `/policies/[slug]` | `shipping-policy`, `refund-policy`, `terms-of-service`, `privacy-policy` |
| `/blog`, `/blog/[slug]` | Featured post, post grid, sidebar with search, categories and popular posts |
| `/search?q=` | Search results; the header search window shows live results and recently viewed products |
| `/thanks` | Where Stripe sends customers after paying |

Every page also exists in English under `/en`, for example `/en/products/raijin`.

## How checkout works

1. Customers add watches (and straps from "Complete your set") to the cart.
2. **Check out** opens `/checkout`, which sends only product slugs and quantities to `/api/checkout`. The server looks up every price and stock level in the database and refuses sold-out or over-stock lines, so nobody can change a price from the browser.
3. The server creates a Checkout Session in the shopper's language, in euros, with free tracked shipping to Spain and the EU and an optional gift note. Stripe Tax works out the VAT inside each price for the buyer's country (see [VAT](#vat)), and shoppers outside the euro zone (Poland, Sweden...) can see prices in their own currency.
4. `/checkout` shows Stripe's payment form (loaded from js.stripe.com, in the store's colors) beside an order summary with the shipping and VAT Stripe calculated. Card details go straight to Stripe and never touch this site.
5. After paying, Stripe sends the customer to `/thanks`, which empties the cart. The **webhook** is what confirms payment: it checks Stripe's signature, then logs the order.

Paid orders are saved by the webhook and managed in the **admin panel** at `/admin` (see [docs/admin.md](docs/admin.md)): production, shipping, stock, commissions, refunds and more. Payments themselves stay in the Stripe Dashboard.

## Admin panel

The back office is at `/admin`: orders and production, stock, products and photos, bespoke commissions, messages, marketing, content, finance and analytics, with two-factor login and roles. Setup and deployment: [docs/admin.md](docs/admin.md). The catalog, blog and policy pages live in the database and are edited there.

## VAT

For every Stripe setting and test vs. live mode, see [docs/stripe.md](docs/stripe.md). What's left to set up is in [STRIPE_INTEGRATION_TODO.md](STRIPE_INTEGRATION_TODO.md).

Product prices include VAT. Checkout turns on Stripe Tax with every price marked VAT-inclusive, so the shopper always pays the listed price and Stripe records how much of it is VAT. Watches use Stripe's *Watches* tax code, straps and storage cases *General – Tangible Goods*, and shipping *Shipping* (`TAX_CODE` in `src/lib/stripe.ts`).

**Stripe only collects VAT where you've added a tax registration.** With none, every order shows €0 VAT and no error. In the Stripe dashboard, under **Tax → Registrations**, add Spain, and add the EU One Stop Shop (OSS) if you've registered for it. Ask your tax advisor which one applies: under €10,000 a year of sales to consumers in other EU countries you charge Spanish VAT everywhere; above it, you charge each buyer's country's VAT, usually declared through OSS. Do this separately in test mode and in live mode.

## Run it locally

You need Node.js 20.9 or newer (22 recommended).

```sh
npm install
npm run dev          # http://localhost:3000 (Spanish) and http://localhost:3000/en
npm run build
npm run preview      # the site in Cloudflare's local runtime (needs a local Postgres: docs/testing.md)
npm run lint
npm run typecheck
npm test             # unit tests; npm run test:site for the smoke and browser tests (docs/testing.md)
```

For payments, copy `.env.example` to `.env.local` and add your Stripe **test** keys. Then forward Stripe's webhook with the [Stripe CLI](https://docs.stripe.com/stripe-cli):

```sh
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,charge.dispute.created --forward-to localhost:3000/api/stripe/webhook
```

If the Stripe CLI is logged in to another account, add `--api-key sk_test_...` so it listens to this one. It prints a `whsec_...` secret: put it in `STRIPE_WEBHOOK_SECRET`. Pay with Stripe's test card `4242 4242 4242 4242`.

### Keys

| Variable | Used by | What it is |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Website | The site's address, where Stripe sends customers back to |
| `STRIPE_SECRET_KEY` | API routes only | `sk_test_...` until launch |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Checkout page | `pk_test_...` until launch. Public by design |
| `STRIPE_WEBHOOK_SECRET` | Webhook route | `whsec_...`: from `stripe listen` locally, from the dashboard endpoint in production |
| `DATABASE_URL` | Migrations, `npm run dev` | Neon's direct URL as a build variable (migrations run before each deploy; the Worker connects through Hyperdrive); empty locally (embedded database in `.data/`) |
| `ADMIN_SECRET`, `ADMIN_SETUP_TOKEN` | Admin panel | Encrypts two-factor secrets; creates the first owner account |
| `UPLOADS_PUBLIC_URL` | Admin panel | Public address of the R2 bucket with uploaded photos (`https://files.nanudi.com`) |
| `CRON_SECRET` | Daily job | Protects `/api/cron/daily` |
| `RESEND_API_KEY` | Form routes | Optional. Turns on the contact, bespoke and newsletter forms |
| `CONTACT_TO` | Form routes | The inbox that receives form messages |
| `CONTACT_FROM` | Form routes | Sender address on a domain verified in Resend |

Git ignores every `.env*` file except `.env.example`. `src/lib/stripe.ts` and `src/lib/mail.ts` import `server-only`, so the build fails if browser code ever imports them.

## Edit the store

Day-to-day content is edited in the admin panel (`/admin`), not in code:

- **Products, collections, prices, stock and photos**: Productos, Colecciones, Stock.
- **Homepage slides, featured watch, sales and discount codes**: Marketing.
- **Blog posts, policy pages and any text on the site**: Contenido.
- **Store details** (email, WhatsApp, social links, build time, shipping price, return days): Ajustes → Tienda.

In code: colors and fonts at the top of `src/app/globals.css`; image sizes in [docs/images.md](docs/images.md). The starting catalog, blog and policies (`src/db/seed-data/`, `src/content/`) are only copied into an empty database.

## Before you launch: replace the placeholders

- Every product, price and stock number (Admin → Productos).
- The WhatsApp number, Instagram, TikTok and YouTube links (Admin → Ajustes → Tienda).
- Real photos for products, collections, hero slides and page headers.
- The promises: build time (5 to 7 days), 24-hour testing, 2-year warranty, free first battery, free EU shipping, 14-day returns, 10% newsletter discount, support hours. Keep only what you actually offer, and create the 10% code in Stripe if you keep that offer.
- Your VAT registrations in Stripe, in live mode (see [VAT](#vat)).
- The policy pages are starting templates: have them checked before launch.
- Bespoke gallery titles are examples of the kind of commissions you take; swap in real ones with photos.
