# Stripe

How Nanudi takes payments: what's set where, how to work in test mode, how to go live, and what's still to do.

Never commit keys. They live in `.env.local` on your computer and in Vercel's environment variables, nowhere else.

## The two modes

Stripe keeps test and live completely apart: separate keys, separate settings, separate data. Setting something up in one doesn't set it up in the other.

| | Test (development) | Live (real money) |
| --- | --- | --- |
| Where | The **nanudi sandbox** (`acct_1UkpY1Qg7m3vTBsx`) | The Nanudi account, once it's activated |
| Keys | `sk_test_...`, `pk_test_...` | `rk_live_...` (restricted, see below), `pk_live_...` |
| Money | None. Test cards only | Real cards, real payouts to your bank |
| Keys go in | `.env.local` | Vercel → Project → Settings → Environment Variables (Production) |
| Webhook secret from | `stripe listen` on your computer | The webhook endpoint you add in the Dashboard |

The code is the same in both modes. Which keys it gets decides which mode it runs in.

## What's set up

### In the code

All checkout settings are in `src/lib/stripe.ts` and `src/lib/shipping.ts`, so they're identical in test and live.

| Setting | Value | Where |
| --- | --- | --- |
| Checkout | Stripe-hosted page, in the shopper's language | `createCheckoutSession()` |
| Prices | Read from `catalog.ts` on the server, VAT included (`tax_behavior: "inclusive"`) | `priceCart()` |
| VAT | Stripe Tax on (`automatic_tax`) | `createCheckoutSession()` |
| Tax codes | Watches `txcd_30060016`; straps and storage `txcd_99999999` (General – Tangible Goods); shipping `txcd_92010001` | `TAX_CODE`, `shipping.ts` |
| Local currencies | Adaptive Pricing on: shoppers in Poland, Sweden, etc. see their own currency; you're paid in euros | `createCheckoutSession()` |
| Shipping | Spain + EU, free tracked shipping, 6–13 business days | `shipping.ts` |
| Extras | Phone number, optional gift note, promotion codes | `createCheckoutSession()` |
| Look | Cream background, teal button, Montserrat | `BRANDING` |
| Payment methods | Not set in code: Stripe shows what's turned on in the Dashboard | Dashboard |
| Order handling | Webhook verifies Stripe's signature, re-reads the session and logs the order | `src/app/api/stripe/webhook/route.ts` |

### In the Stripe Dashboard (test mode only, so far)

| Setting | Value | Dashboard location |
| --- | --- | --- |
| Tax head office | Spain | Tax → Settings |
| Tax registration | Spain, standard VAT, "small seller" scheme: Spanish VAT (21%) on every EU order | Tax → Registrations |
| Payment methods | Cards, Apple Pay, Google Pay, Link, Klarna, PayPal, Bizum, plus Stripe's other defaults | Settings → Payment methods |

The "small seller" scheme fits while your sales to consumers in other EU countries stay under €10,000 a year. Above that, you charge each buyer's own country's VAT, usually through the EU One Stop Shop (OSS). Confirm with your tax advisor before going live and if your sales grow.

## Working in test mode

1. Put the test keys in `.env.local` (copy `.env.example` if the file doesn't exist):

   ```sh
   STRIPE_SECRET_KEY=sk_test_...
   STRIPE_WEBHOOK_SECRET=whsec_...   # from step 2
   ```

2. Forward Stripe's events to your computer. If the Stripe CLI is logged in to another account, `--api-key` makes it listen to Nanudi:

   ```sh
   stripe listen --api-key sk_test_... \
     --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed \
     --forward-to localhost:3000/api/stripe/webhook
   ```

   It prints a `whsec_...` secret. Put it in `STRIPE_WEBHOOK_SECRET` and restart `npm run dev`.

3. Run `npm run dev`, add a watch to the cart and check out. Any future expiry date, CVC and postcode work.

   | Card | What happens |
   | --- | --- |
   | `4242 4242 4242 4242` | Pays |
   | `4000 0025 0000 3155` | Asks for 3D Secure, then pays |
   | `4000 0000 0000 0002` | Declined |

   Klarna, PayPal and Bizum open a Stripe test page where you choose to approve or fail the payment.

4. Check the result: the `stripe listen` terminal shows the event, the `npm run dev` terminal logs `order paid` with the items, VAT and shipping address, and the payment appears in the Dashboard under **Payments**.

Test payments never cost anything, so test freely. Sandbox data doesn't count towards tax thresholds.

## Going live

Do these in order. Steps 2 to 5 happen in the Dashboard in **live mode**: they don't carry over from test mode.

1. **Activate the account.** In the Dashboard, complete the business details, identity check and bank account for payouts.
2. **Tax.** Under Tax → Settings, set the head office address (your full business address). Under Tax → Registrations, add Spain with the scheme your advisor confirms, plus OSS if it applies. Without a registration, every order collects €0 VAT and nothing warns you.
3. **Payment methods.** Under Settings → Payment methods, turn on Klarna, PayPal and Bizum. PayPal asks you to link a PayPal business account; Bizum may need a request and approval.
4. **Webhook endpoint.** Under Developers → Webhooks, add `https://<your-domain>/api/stripe/webhook` with the events `checkout.session.completed`, `checkout.session.async_payment_succeeded` and `checkout.session.async_payment_failed`. Copy its signing secret (`whsec_...`).
5. **A restricted key.** Under Developers → API keys, create a restricted key instead of using the full secret key, so a leaked key can do less. Give it write access to Checkout Sessions, then confirm a test purchase works with it.
6. **Vercel.** In Production environment variables set `STRIPE_SECRET_KEY` (the `rk_live_...` key), `STRIPE_WEBHOOK_SECRET` (from step 4) and `NEXT_PUBLIC_SITE_URL` (`https://nanudi.com`). Redeploy.
7. **One real purchase.** Buy the cheapest item with your own card, check the VAT on the receipt and the order in the Dashboard and Vercel logs, then refund it from the Dashboard.

Keep using the test keys locally after launch. Only Vercel's Production environment gets live keys.

## Still to do

**Before launch**

- [ ] Fill in `STRIPE_WEBHOOK_SECRET` in `.env.local` and run a full test purchase (see [Working in test mode](#working-in-test-mode)).
- [ ] Confirm the VAT scheme with your tax advisor: Spain "small seller" now, or OSS.
- [ ] Do the [Going live](#going-live) steps.
- [ ] Customer receipts: turn on Settings → Customer emails → Successful payments, so buyers get an email from Stripe. The site doesn't send one itself yet.
- [ ] Create the 10% newsletter discount as a promotion code (Products → Coupons) if you keep that offer, in both test and live mode.
- [ ] Set the preset tax code under Tax → Settings to Watches (`txcd_30060016`). The code sets its own tax codes, but anything made in the Dashboard (payment links, invoices for bespoke commissions) uses the preset, currently General – Electronically Supplied Services, which is wrong for watches.

**Later**

- [ ] An order list of your own. Orders live only in the Stripe Dashboard; `fulfill()` in the webhook just logs them. Add a database and an order-confirmation email there when the volume calls for it.
- [ ] Stock. Sold-out pieces are set by hand in `catalog.ts`; checkout doesn't lower stock after a sale. One-of-a-kind watches can sell twice if two people check out at once.
- [ ] Bespoke commissions. They're quoted by email today. Stripe Invoices or Payment Links (with tax on) can take a deposit and the final payment.
- [ ] Business buyers. Turning on VAT number collection at checkout lets EU businesses get the reverse charge and a proper invoice.
- [ ] Watch the €10,000 EU threshold. Tax → Registrations shows "Needs attention" when Stripe thinks you may need to register elsewhere.

## Where to look when something's wrong

| Symptom | Check |
| --- | --- |
| Checkout says it opens soon | `STRIPE_SECRET_KEY` is missing in that environment |
| Order paid but nothing logged | `STRIPE_WEBHOOK_SECRET` doesn't match the endpoint, or `stripe listen` isn't running. Dashboard → Developers → Webhooks shows each delivery and its response |
| VAT shows €0 | No tax registration in that mode, or the head office address isn't set |
| A payment method doesn't show | It's off in that mode, or the shopper's country or currency doesn't support it |
