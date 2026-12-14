# What's left to do

Work for after launch. **Before launch, follow [GO_LIVE.md](GO_LIVE.md).** How-to details: [docs/admin.md](docs/admin.md) (admin panel and deployment) and [docs/stripe.md](docs/stripe.md) (payments). The Stripe integration record is in [STRIPE_INTEGRATION_TODO.md](STRIPE_INTEGRATION_TODO.md).

## 1. Not built yet

- [ ] **More automated tests** ([docs/testing.md](docs/testing.md)). Not covered yet: webhook handling of real payment events (paid, expired, refunded, out of order), stock holds under concurrent checkouts, refunds, and the commission payment flow.
- [ ] **Shipping labels**: connect a shipping service (Packlink, Sendcloud or Correos) once you choose a carrier. Tracking numbers and links already work.
- [ ] **Invoices**: issue them from Stripe or your accounting software. Building them into the panel would bring in Spain's Verifactu rules.
- [ ] **Commission refunds**: the order page refunds the deposit payment; refund a balance payment from the Stripe Dashboard (it's a separate payment).
- [ ] **Stripe fees** are recorded when available at payment time; some payment methods report them later, so the finance page can undercount fees. A small job could fill them in afterwards.
- [ ] **Customer accounts** (order history for buyers) and **abandoned-checkout emails** (need prior marketing consent).
- [ ] **Site texts editor**: policy page tables can't be edited in the panel yet (they're kept as they are).

## 2. Housekeeping

- [ ] `marketing/` (231 MB of source images) isn't in git. Keep it in Google Drive or similar, or add it to `.gitignore` so it's never committed by accident.
- [ ] `.env.local` holds a local test admin account and the local Stripe webhook secret: development only.
