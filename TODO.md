# What's left to do

Everything still open before and after launch, in order. How-to details: [docs/admin.md](docs/admin.md) (admin panel and deployment) and [docs/stripe.md](docs/stripe.md) (payments). The Stripe integration record is in [STRIPE_INTEGRATION_TODO.md](STRIPE_INTEGRATION_TODO.md).

## 1. Deploy (blocks launch)

- [ ] **Database.** Create a Postgres database (Vercel → Storage → Neon, or Supabase). Set `DATABASE_URL` (pooled) and, if offered, `DATABASE_URL_UNPOOLED`. Turn on daily backups.
- [ ] **Photo storage.** Vercel → Storage → Blob, connected to the project (sets `BLOB_READ_WRITE_TOKEN`).
- [ ] **Admin secrets.** Set `ADMIN_SECRET` (32+ random characters; never change it later), `ADMIN_SETUP_TOKEN`, `CRON_SECRET`, and `NEXT_PUBLIC_SITE_URL=https://nanudi.com`.
- [ ] **Email.** Create a Resend account, verify `nanudi.com`, set `RESEND_API_KEY`, `CONTACT_TO` and `CONTACT_FROM`.
- [ ] **First account.** After the first deploy, open `/admin`, create the owner account with the setup token, set up two-factor, and invite the team (Ajustes → Equipo).

## 2. Stripe live mode (blocks launch)

- [ ] Activate the Stripe account (business details, identity, bank account for payouts).
- [ ] Create a **restricted key** with the permissions listed in [docs/admin.md](docs/admin.md#deploy-vercel) and set it as `STRIPE_SECRET_KEY`; set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the `pk_live_…` key. Redeploy.
- [ ] Add the live **webhook endpoint** `https://nanudi.com/api/stripe/webhook` with the six events in [docs/admin.md](docs/admin.md#stripe-events); set `STRIPE_WEBHOOK_SECRET`.
- [ ] **VAT**: in live mode, set the head office address and add the Spain registration (confirm the scheme with your *gestor*: "small seller" now, OSS above €10,000 a year of EU cross-border sales).
- [ ] **Payment methods** in live mode: turn on PayPal (link the PayPal business account), Bizum (may need approval) and Klarna.
- [ ] Register `nanudi.com` under Settings → Payment method domains, or Apple Pay and Google Pay won't show in the payment form.
- [ ] Turn on customer receipts (Settings → Customer emails → Successful payments).
- [ ] Set the preset tax code to Watches (`txcd_30060016`) under Tax → Settings.
- [ ] Make one real purchase with your own card, check it in Admin → Pedidos and in Stripe, then refund it from the order page.

## 3. Check in production (never tested locally)

- [ ] **Emails**: shipping/tracking, "your watch is finished", commission quote, sketch and messages, team invitations and alerts. Locally they were only logged, because Resend wasn't configured.
- [ ] **Migrations on real Postgres**: the first `npm run build` with `DATABASE_URL` set runs `scripts/db-migrate.mjs`. Check the build log says "db:migrate: up to date".
- [ ] **Uploads to Vercel Blob**: a product photo, a sketch, a homepage image.
- [ ] **Daily job**: after the first morning, `/admin/notifications` or the Vercel cron log should show it ran.
- [ ] **Ajustes → Sistema** shows ✅ on every row.
- [ ] **Phones**: the payment page (`/checkout`), the production board and the order page, on an actual phone.

## 4. Business and content decisions

- [ ] **Rights to the artwork.** The Anime collection uses other companies' characters and downloaded fan art; every product's rights field still says "Sin comprobar". Decide per design: own art, commissioned with rights, licensed, or remove it. Unlicensed characters can lead to takedowns and to Stripe closing the account.
- [ ] **"Hand-painted, no prints or stickers"** appears on every product page and in the copy. If any dials are printed, change the claim (Contenido → Textos) or the product descriptions.
- [ ] **Product photos.** Replace the mockups with photos of the real watches (Productos → Fotos; the production board's finished-watch photo can be reused). The base watch photos in `assets/mockups/` are other sellers' listing photos: fine for mockups, not as product photos.
- [ ] **Placeholders**: every product name, price and stock number; WhatsApp number and social links (Ajustes → Tienda); bespoke gallery examples; the promises on the site (2-year warranty, 24-hour test, free battery, support hours). Keep only what you actually offer.
- [ ] **Legal pages** (Contenido → Páginas legales) are templates: have them reviewed.
- [ ] **Newsletter discount**: the site promises 10% to subscribers. Create the code in Marketing → Códigos de descuento, or remove the promise.
- [ ] **Materials**: add base watches, straps and boxes in Stock y materiales and link them to products, so they're deducted on each sale.
- [ ] **Production stages**: adjust the board's columns to how you actually work (Ajustes → Tienda).

## 5. Not built yet (later)

- [ ] **Automated tests.** There are none. Priorities: the webhook (duplicate and out-of-order events), stock holds under concurrent checkouts, refunds, and the commission payment flow.
- [ ] **Rate limiting** on the public endpoints (`/api/contact`, `/api/newsletter`, `/api/checkout`, `/api/track`). Only a hidden spam field protects the forms today.
- [ ] **Shipping labels**: connect a shipping service (Packlink, Sendcloud or Correos) once you choose a carrier. Tracking numbers and links already work.
- [ ] **Invoices**: issue them from Stripe or your accounting software. Building them into the panel would bring in Spain's Verifactu rules.
- [ ] **Commission refunds**: the order page refunds the deposit payment; refund a balance payment from the Stripe Dashboard (it's a separate payment).
- [ ] **Stripe fees** are recorded when available at payment time; some payment methods report them later, so the finance page can undercount fees. A small job could fill them in afterwards.
- [ ] **Customer accounts** (order history for buyers) and **abandoned-checkout emails** (need prior marketing consent).
- [ ] **Site texts editor**: policy page tables can't be edited in the panel yet (they're kept as they are).

## 6. Housekeeping

- [ ] `marketing/` (231 MB of source images) isn't in git. Keep it in Google Drive or similar, or add it to `.gitignore` so it's never committed by accident.
- [ ] `.env.local` holds a local test admin account and the local Stripe webhook secret: development only.
