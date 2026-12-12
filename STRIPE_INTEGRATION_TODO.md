# Stripe integration: what's left

This is the single list of what's still to set up or decide for Nanudi's payments. For how everything works, and test vs. live mode, see [docs/stripe.md](docs/stripe.md).

## Values to Replace

None. The checkout uses real values everywhere: `mode` is `payment` (one-time purchases), `return_url` is the store's own `/thanks` page, and `line_items` are built from the prices in `src/lib/catalog.ts`. There are no `price_...` placeholders.

**Files that build the Checkout Session:**
- [src/lib/stripe.ts](src/lib/stripe.ts)
- [src/lib/shipping.ts](src/lib/shipping.ts)

| Field | Current Value | What to Set |
|-------|--------------|-------------|
| mode | `payment` | Nothing. Correct for one-time purchases. |
| return_url | `<site>/thanks?session_id={CHECKOUT_SESSION_ID}` (`/en/thanks` in English) | Nothing. Set `NEXT_PUBLIC_SITE_URL` to `https://nanudi.com` in production so it points at the live site. |
| line_items | Built from `catalog.ts` with `price_data` | Nothing. Edit prices in `catalog.ts`; checkout always reads them on the server. |

## Configured Parameters

From Checkout Studio, plus the store settings you chose to keep where Studio's defaults differed.

**Files containing these parameters:**
- [src/lib/stripe.ts](src/lib/stripe.ts): Checkout Session
- [src/components/checkout-view.tsx](src/components/checkout-view.tsx): form appearance and layout

| Parameter | Value | Source |
|-----------|-------|--------|
| ui_mode | `form` | Checkout Studio |
| integration_identifier | `custom_embedded_web_0001` | Checkout Studio |
| billing_address_collection | `auto` | Checkout Studio |
| submit_type | `auto` | Checkout Studio |
| automatic_tax | `{ enabled: true }` | Kept (Studio had `false`). Needed to record VAT |
| phone_number_collection | `{ enabled: true }` | Kept (Studio had `false`) |
| shipping_address_collection, shipping_options | Spain + EU, free tracked shipping | Kept. Studio had none; physical watches need an address |
| custom_fields | Optional gift note | Kept |
| locale | Shopper's language (`es` / `en`) | Kept. Stripe.js also loads in that language |
| adaptive_pricing | `{ enabled: true }` | Kept |
| allow_promotion_codes | `true` | Kept |
| payment_method_collection | Not set | Studio's `always` only applies to subscriptions |
| Form layout | `expanded` (single page) | Checkout Studio |
| Appearance | `stripe` theme, spaced inputs, teal `#40bec1`, Montserrat | Studio layout with the store's colors |

Removed from the session when moving from the hosted page to the form: `success_url` and `cancel_url` (replaced by `return_url`), `branding_settings` (now the form's appearance), and `origin_context` (Stripe rejects it with `ui_mode: form`). The previous `integration_identifier` (`nanudi_cart_kqvmzwtp`) is replaced by Studio's.

## Setup

**Environment variables** (`.env.local` locally; Vercel → Settings → Environment Variables in production):

| Variable | Test | Live |
|----------|------|------|
| `STRIPE_SECRET_KEY` | `sk_test_...` (set) | `rk_live_...` restricted key |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | `pk_test_...` (set) | `pk_live_...` |
| `STRIPE_WEBHOOK_SECRET` | From `stripe listen` (**not set yet**) | From the Dashboard webhook endpoint |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | `https://nanudi.com` |

**Dependencies:** `stripe` (server), `@stripe/stripe-js` and `@stripe/react-stripe-js` (payment form). `npm install` covers them. Stripe.js itself always loads from js.stripe.com, never from the bundle.

**New files:**
- `src/app/[lang]/checkout/page.tsx`: the `/checkout` page (`/en/checkout` in English)
- `src/components/checkout-view.tsx`: creates the session, shows Stripe's form and the order summary

## How it works

1. **Check out** in the cart drawer opens `/checkout`.
2. The page sends the cart's product slugs and quantities to `/api/checkout`. The server prices them from `catalog.ts`, creates a Checkout Session and returns its client secret.
3. Stripe's form collects email, shipping address, phone and payment. The summary beside it shows the shipping and VAT Stripe calculates for the address.
4. After payment, Stripe sends the shopper to `/thanks`, which empties the cart.
5. Stripe calls `/api/stripe/webhook` (`checkout.session.completed`), which verifies the signature and logs the order. That's the real confirmation; the thanks page is only a message.

## Testing

| Card | Result |
|------|--------|
| `4242 4242 4242 4242` | Pays |
| `4000 0025 0000 3155` | Asks for 3D Secure, then pays |
| `4000 0000 0000 9995` | Declined |

Use any future expiry date, any CVC and any postcode. Klarna, PayPal and Bizum open a Stripe test page where you approve or fail the payment. A test purchase on 2026-12-12 completed end to end: €149.00 with €25.86 Spanish VAT, shipped to Madrid, through to `/thanks`.

## Next steps

**Before launch**

- [ ] Fill in `STRIPE_WEBHOOK_SECRET` in `.env.local` from `stripe listen --api-key sk_test_... --forward-to localhost:3000/api/stripe/webhook`, and check that a test order is logged.
- [ ] Confirm the VAT scheme with your tax advisor: Spain "small seller" now, or OSS.
- [ ] Do the [Going live](docs/stripe.md#going-live) steps: activate the account, add VAT and payment methods in live mode, register `nanudi.com` for Apple Pay and Google Pay, add the webhook endpoint, create a restricted key, set the live keys in Vercel, make one real purchase and refund it.
- [ ] Customer receipts: turn on Settings → Customer emails → Successful payments, so buyers get an email from Stripe. The site doesn't send one itself yet.
- [ ] Create the 10% newsletter discount as a promotion code (Products → Coupons) if you keep that offer, in test and live mode.
- [ ] Set the preset tax code under Tax → Settings to Watches (`txcd_30060016`). Checkout sets its own codes, but anything made in the Dashboard (payment links, invoices for bespoke commissions) uses the preset, currently General – Electronically Supplied Services.
- [ ] Check `/checkout` on a phone. The order summary moves above the form on small screens; it was only tested on desktop.

**Later**

- [ ] An order list of your own. Orders live only in the Stripe Dashboard; `fulfill()` in the webhook just logs them. Add a database and an order-confirmation email there when volume calls for it.
- [ ] Stock. Sold-out pieces are set by hand in `catalog.ts`, and checkout doesn't lower stock after a sale, so a one-of-a-kind watch can sell twice if two people check out at once.
- [ ] Bespoke commissions. They're quoted by email today. Stripe Invoices or Payment Links (with tax on) can take a deposit and the final payment.
- [ ] Business buyers. Turning on VAT number collection (`tax_id_collection`) lets EU businesses get the reverse charge and a proper invoice.
- [ ] Watch the €10,000 EU threshold. Tax → Registrations shows "Needs attention" when Stripe thinks you may need to register elsewhere.

## Resources

- Stripe support: https://support.stripe.com
- Stripe MCP (connect Claude to your Stripe account): https://docs.stripe.com/mcp
- Embedded form guide: https://docs.stripe.com/checkout/form/quickstart
