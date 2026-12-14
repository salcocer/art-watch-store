# Going live

Everything left before nanudi.com opens, in order. Tick items off as you go. How-to details: [docs/admin.md](docs/admin.md) (admin panel and deployment) and [docs/stripe.md](docs/stripe.md) (payments). Work for after launch is in [TODO.md](TODO.md).

## 1. Decisions (start now: these take the longest)

- [ ] **Rights to the artwork.** The biggest risk. The Anime collection uses other companies' characters and downloaded fan art, and every product's rights field still says "Sin comprobar". Decide per design: own art, commissioned with rights, licensed, or removed. Unlicensed characters can lead to takedowns and to Stripe closing the account.
- [ ] **Terms of service.** They say "We don't reproduce protected characters or trademarks without their owners' permission", which the Anime collection contradicts today. Make them match the rights decision.
- [ ] **VAT scheme.** Confirm with your *gestor*: Spain "small seller" now, OSS above €10,000 a year of EU cross-border sales.
- [ ] **"Hand-painted, no prints or stickers"** appears on every product page and in the copy. If any dials are printed, change the claim (Contenido → Textos) or the product descriptions.
- [ ] **Promises on the site**: 2-year warranty, 24-hour test, free battery, support hours, free shipping to the EU. Keep only what you actually offer.
- [ ] **Newsletter discount.** The site promises 10% to subscribers. Create the code (Marketing → Códigos de descuento, and as a promotion code in Stripe), or remove the promise.

## 2. Content

- [ ] **Aviso legal** (`/policies/legal-notice`): fill in the bracketed owner name, NIF and address in Contenido → Páginas legales. Spanish law (LSSI) requires them.
- [ ] **Legal pages** (shipping, returns, terms, privacy, Aviso legal) are templates: have them reviewed.
- [ ] **Products**: final names, prices and stock numbers for every watch. Publish Aozora or leave it as a draft.
- [ ] **Product photos.** Replace the mockups with photos of the real watches (Productos → Fotos). The base watch photos in `assets/mockups/` are other sellers' listing photos: fine for mockups, not as product photos.
- [ ] **Store details** (Ajustes → Tienda): WhatsApp number, social links, production stages.
- [ ] **Bespoke gallery examples**: real ones, or remove them.
- [ ] **Materials**: add base watches, straps and boxes in Stock y materiales and link them to products, so they're deducted on each sale.

## 3. Hosting (Cloudflare)

The site runs on Cloudflare Workers. Step by step, with the exact commands: [CLOUDFLARE_DEPLOY.md](CLOUDFLARE_DEPLOY.md), Parts A and D.

- [x] **Workers Paid plan** ($5/month).
- [ ] **Domain.** `nanudi.com` on Cloudflare (nameservers or Cloudflare Registrar). Pick one main address (with or without `www`) and redirect the other to it.
- [x] **Database.** Cloudflare D1 `nanudi-db` (Western Europe), ID in `wrangler.jsonc`. Backups: D1 Time Travel keeps 30 days.
- [x] **Storage.** R2 buckets `nanudi-uploads` and `nanudi-next-cache`; D1 database `nanudi-next-tags` for cache tags.
- [ ] **Photo domain.** Once `nanudi.com` is on Cloudflare: R2 → `nanudi-uploads` → Custom domain `files.nanudi.com`.
- [ ] **Email.** Cloudflare Email Service: once nanudi.com is on Cloudflare, onboard it in Email Service → Email Sending ([NEXT_STEPS.md](NEXT_STEPS.md), step 1). Sender `hola@nanudi.com`, shop inbox `team@nanudi.com` (`wrangler.jsonc`).
- [ ] **Deploys from GitHub** (Workers Builds) with the build variables and runtime secrets from CLOUDFLARE_DEPLOY.md, step D2. `ADMIN_SECRET`: 32+ random characters, never change it later. `UPLOADS_PUBLIC_URL=https://files.nanudi.com`.
- [ ] **Deploy**, then check the deploy log shows the D1 migrations applied (or "No migrations to apply").
- [ ] **First account.** Open `/admin`, create the owner account with the setup token, set up two-factor, and invite the team (Ajustes → Equipo).

## 4. Stripe live mode

Full steps: [docs/stripe.md → Going live](docs/stripe.md#going-live).

- [ ] Activate the account: business details, identity, bank account for payouts.
- [ ] Create a **restricted key** with the permissions in [docs/admin.md](docs/admin.md#deploy-cloudflare) and set it as `STRIPE_SECRET_KEY`. Set `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` to the `pk_live_…` key.
- [ ] Add the live **webhook endpoint** `https://nanudi.com/api/stripe/webhook` with the six events in [docs/admin.md](docs/admin.md#stripe-events), and set `STRIPE_WEBHOOK_SECRET`.
- [ ] **VAT**: set the head office address and add the Spain registration (the scheme from section 1).
- [ ] Set the preset tax code to Watches (`txcd_30060016`) under Tax → Settings.
- [ ] **Payment methods**: turn on PayPal (link the PayPal business account), Bizum (may need approval) and Klarna.
- [ ] Register `nanudi.com` under Settings → Payment method domains, or Apple Pay and Google Pay won't show.
- [ ] Turn on customer receipts (Settings → Customer emails → Successful payments). The site doesn't send its own.
- [ ] Turn on email alerts for failed webhooks, so you hear about it if orders stop reaching the admin panel.
- [ ] **Redeploy** so the live keys take effect (`NEXT_PUBLIC_` values are built into the site).

## 5. Final checks (on the live site, before announcing it)

- [ ] **Ajustes → Sistema** shows ✅ on every row.
- [ ] **One real purchase** with your own card: it appears in Admin → Pedidos and in Stripe, stock goes down, the receipt arrives. Then refund it from the order page.
- [ ] **On a real phone**: the payment page (`/checkout`), the production board and the order page.
- [ ] **Forms**: send the contact form, a bespoke request and a newsletter sign-up. Check each arrives in the admin panel and by email.
- [ ] **Emails never tested locally**: shipping/tracking, "your watch is finished", commission quote, sketch and messages, team invitations and alerts.
- [ ] **Uploads**: a product photo, a sketch and a homepage image all save to R2 and load from `files.nanudi.com`.
- [ ] **Share preview**: paste `https://nanudi.com` into WhatsApp or another app and check the image and title show.
- [ ] **Google**: add the site to Google Search Console and submit `https://nanudi.com/sitemap.xml`.

## 6. First days after launch

- [ ] **Daily job**: after the first morning, `/admin/notifications` or the Worker's Cron Trigger log shows it ran.
- [ ] Watch the Worker's logs (Cloudflare → Workers → nanudi → Logs) and Stripe's webhook page for errors.
- [ ] Consider error tracking (Sentry or similar): nothing alerts you today if checkout starts failing.
