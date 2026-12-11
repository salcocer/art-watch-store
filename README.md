# Dial Atelier (working name)

An online store for hand-painted art watches: limited editions, plus bespoke commissions where the customer describes their idea at checkout.

It's a **Next.js** site that is also its own backend, with **Stripe Checkout** for payments. The architecture follows [casio-mod-website](https://github.com/salcocer/casio-mod-website); the look takes cues from editorial watch and art stores (warm neutrals, serif headlines, collection tiles, a slide-out cart).

The site runs before any keys are set up: the cart works, and Checkout says it opens soon. Add the Stripe keys and it takes real (test) payments.

## Stack

| Layer | Technology | Where | What it does |
| --- | --- | --- | --- |
| Website and backend | Next.js 16 (App Router), React 19 | `src/app` | Pages, plus API routes that act as the backend |
| Payments | Stripe Checkout and webhooks | `src/lib/stripe.ts` | Stripe's hosted payment page, and a webhook that confirms each paid order |
| Catalog | TypeScript | `src/lib/catalog.ts` | Store details, collections, products and prices |
| Cart | `useSyncExternalStore` + `localStorage` | `src/lib/cart.ts` | Lives in the browser, survives reloads |
| Hosting | Vercel | | Runs the site and its API routes |
| Tooling | ESLint, TypeScript 6, GitHub Actions, Node 22 | `.github/workflows/ci.yml` | Type-check, lint and build on every pull request and push to `main` |

## How it works

```mermaid
flowchart LR
  B[Browser] -->|pages| W[Next.js pages]
  B -->|cart: ids + quantities| A[/api/checkout]
  A -->|secret key, catalog prices| C[Stripe Checkout]
  B -->|pays| C
  C -->|signed webhook| H[/api/stripe/webhook]
```

1. Customers add watches to the cart. Each line is a product, a case option and a quantity.
2. **Checkout** sends only those ids to `/api/checkout`. The server looks up every price in `catalog.ts`, so nobody can change a price from the browser.
3. The server creates a Stripe Checkout page with the line items, shipping (flat fee, free over a threshold, any country), an optional gift note, and a required "Your bespoke idea" field if the cart holds a commission.
4. Stripe sends the customer back to `/thanks`, which empties the cart. The `/thanks` page only shows a message: the **webhook** is what confirms payment. It checks Stripe's signature, then logs the order (items, shipping address, bespoke idea, gift note).

Orders live in the Stripe dashboard under **Payments**. When you want your own order list or confirmation emails, add them in `fulfill()` in `src/app/api/stripe/webhook/route.ts` (casio-mod-website uses Supabase for this).

## Pages

| Route | What it is |
| --- | --- |
| `/` | Hero, collection tiles, favourites, bespoke and limited panels, process, gifting, story, FAQ |
| `/shop`, `/shop?c=ocean` | All watches, filtered by collection |
| `/shop/[slug]` | Product page: case picker that switches the picture, quantity, details |
| `/collections` | All collections |
| `/bespoke` | How commissions work, with the commission's buy box |
| `/faq` | Questions plus shipping and returns |
| `/thanks` | Where Stripe sends customers after paying |

## Run it locally

You need Node.js 20.9 or newer (22 recommended).

```sh
npm install
npm run dev          # http://localhost:3000
npm run build        # production build
npm run lint
npm run typecheck
```

For payments, copy `.env.example` to `.env.local` and add your Stripe **test** keys. Then, in a second terminal, forward Stripe's webhook to your computer with the [Stripe CLI](https://docs.stripe.com/stripe-cli):

```sh
stripe listen --events checkout.session.completed,checkout.session.async_payment_succeeded --forward-to localhost:3000/api/stripe/webhook
```

It prints a `whsec_...` secret: put that in `STRIPE_WEBHOOK_SECRET`. Pay with Stripe's test card `4242 4242 4242 4242`.

### Keys

| Variable | Used by | What it is |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Website | The site's address, where Stripe sends customers back to |
| `STRIPE_SECRET_KEY` | API routes only | `sk_test_...` until launch |
| `STRIPE_WEBHOOK_SECRET` | Webhook route | `whsec_...`: from `stripe listen` locally, from the dashboard endpoint in production |

Git ignores every `.env*` file except `.env.example`. `src/lib/stripe.ts` imports `server-only`, so the build fails if browser code ever imports it.

## Deploy to Vercel

1. Import this repo in Vercel and add the three variables above.
2. In Stripe → Developers → Webhooks, add an endpoint at `https://your-domain.com/api/stripe/webhook` for `checkout.session.completed` and `checkout.session.async_payment_succeeded`, and copy its signing secret into `STRIPE_WEBHOOK_SECRET`.

## Edit products and prices

Everything lives in `src/lib/catalog.ts`:

- `STORE`: name, email, socials, currency, shipping fee, free-shipping threshold, return window, build time.
- `COLLECTIONS`: the six collection tiles.
- `PRODUCTS`: each design, with its case options and prices, a badge (`New`, `Bestseller`, `Limited`), an optional `compareAt` sale price, and `edition` size.
- `FAQS`: the questions on the home and FAQ pages.

Colors and fonts are at the top of `src/app/globals.css`.

## Before you launch: replace the placeholders

- The store name, email and social links (`STORE`).
- Every product, price and the shipping fee. They're placeholders.
- The watch drawings: `src/components/watch-art.tsx` draws each design as an SVG so the site looks finished without photos. Swap in real product photos once you shoot them.
- The promises on the home and FAQ pages: build times, 24-hour testing, returns, gift box, handwritten notes, the story section and its numbers. Keep only what you actually do.
- The payment method labels in the footer: match them to what you enable in Stripe.
