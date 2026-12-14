# Admin panel

The store's back office, at `/admin`. What each area is for and why is in [admin-panel.md](admin-panel.md); this page is how to run it.

## Run it locally

Nothing to install: `npm run dev` uses a local copy of the D1 database in `.wrangler/` (ignored by git). `npm run dev` applies the migrations first, and the catalog, blog and policy pages are filled in the first time a page loads.

1. In `.env.local`, set `ADMIN_SECRET` (32+ random characters), `ADMIN_SETUP_TOKEN` and `CRON_SECRET`. Generate values with:

   ```sh
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

2. `npm run dev`, open http://localhost:3000/admin. With no accounts yet it shows **Primera configuración**: enter the setup token, your name, email and a password (12+ characters).
3. Scan the QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…) and type the code. Everyone sets this up before entering the panel.
4. For orders to arrive, forward Stripe's events (see [Stripe events](#stripe-events)).

To start over locally, stop the dev server and delete `.wrangler/`.

## Deploy (Cloudflare)

The site runs on Cloudflare Workers; the full walk-through, with commands, is [CLOUDFLARE_DEPLOY.md](../CLOUDFLARE_DEPLOY.md). For the admin panel specifically:

1. **Database.** Cloudflare D1 (`nanudi-db`, binding `DB`). `npm run deploy` applies the migrations (`npm run db:migrate:remote`) before deploying the new code. D1 keeps 30 days of history (Time Travel) for restores. The catalog, blog and policies are copied in on first use.
2. **Photos.** The R2 bucket `nanudi-uploads` (binding `UPLOADS`), public at `files.nanudi.com`; set `UPLOADS_PUBLIC_URL=https://files.nanudi.com`. The Images binding resizes every upload.
3. **Secrets.** Set `ADMIN_SECRET` (never change it afterwards, or everyone must set up two-factor again), `ADMIN_SETUP_TOKEN`, `CRON_SECRET` and `NEXT_PUBLIC_SITE_URL` (`https://nanudi.com`, also as a build variable).
4. **Email.** Cloudflare Email Service, through the `EMAIL` binding: onboard nanudi.com in Email Service → Email Sending. `CONTACT_TO` (the shop's inbox) and `CONTACT_FROM` (the sender) are in `wrangler.jsonc`. Until then nothing breaks, but customers don't get shipping or commission emails and the team doesn't get alerts.
5. **Stripe webhook.** Add the endpoint with the [events below](#stripe-events) and set `STRIPE_WEBHOOK_SECRET`. If you use a restricted key, it needs: Checkout Sessions (write), Payment Intents and Charges (read), Refunds (write), Coupons and Promotion Codes (write), Tax Registrations (read), Account (read).
6. Deploy, open `/admin`, create the owner account and set up two-factor. Then invite the team from **Ajustes → Equipo**.
7. The daily job runs at 07:00 UTC (the Cron Trigger in `wrangler.jsonc`). Check **Ajustes → Sistema**: every row should be ✅.

## Stripe events

The webhook (`/api/stripe/webhook`) saves orders, records commission payments, releases held stock and keeps refunds in step. It needs these events:

```
checkout.session.completed
checkout.session.async_payment_succeeded
checkout.session.async_payment_failed
checkout.session.expired
charge.refunded
charge.dispute.created
```

Locally:

```sh
stripe listen --api-key sk_test_... \
  --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.async_payment_failed,checkout.session.expired,charge.refunded,charge.dispute.created \
  --forward-to localhost:3000/api/stripe/webhook
```

## Roles

| Role | Can |
| --- | --- |
| Propietario (owner) | Everything: refunds, prices, team, settings, finance |
| Taller (workshop) | Orders, production board, stock, product photos, commissions. No refunds or prices |
| Atención al cliente (support) | Inbox, customers, order status, commissions and quotes, content. No refunds |

Every page and action checks the role on the server. Refunds, price changes, team changes and data exports are recorded in **Ajustes → Actividad**.

## Day to day

- **Inicio**: what to paint, what's late, what to ship, unanswered commissions and messages, low stock; sales and the EU VAT threshold for the owner.
- **Pedidos → order**: production stage, assignee, photo of the finished watch (emailed to the customer with "listo"), tracking number (emails the customer), packing slip, refunds, notes, full history.
- **Producción**: drag orders between stages (or use the arrows on a phone). Red is late, amber is due within 2 days. Stages are set in **Ajustes → Tienda**.
- **Encargos**: quote → the customer pays the deposit on their private page → upload the sketch → they approve or ask for changes → they pay the balance (and give the address) → ship from the order. The deposit opens an order on the production board.
- **Productos**: everything the shop sells. Saving updates the shop at once. **Generar foto** places a dial artwork on a base watch to make a product photo.
- **Stock y materiales**: pieces held by open checkouts, adjustments with a reason, and materials (base watches, straps, boxes) that are deducted when a product sells.
- **Marketing**: discount codes (created in Stripe), sales, the homepage, newsletter list (CSV) and abandoned checkouts.
- **Contenido**: blog, policy pages (every save keeps the previous version) and any text on the site.
- **Finanzas e IVA**: monthly totals, VAT by country, the €10,000 EU threshold, and CSVs for the accountant.
- **Analítica**: anonymous counts (no cookies): visits by source, product views, add to cart, checkout, sales.

## Stock holds

Checkout holds limited pieces for 31 minutes. If the shopper pays, the hold becomes a sale and stock goes down; if the checkout expires, Stripe sends `checkout.session.expired` and the piece is free again. A cart that reopens checkout releases its own earlier hold. The daily job releases any hold whose expiry event never arrived.

## Notes

- Order numbers (#1001…) aren't invoice numbers.
- Base watch photos and the measured dial outline used by the mockup generator are in `assets/mockups/`.
- `src/db/seed-data/catalog.ts`, `src/content/blog.ts` and `src/content/policies.ts` are only the starting content for an empty database. After that, edit in the panel.
- After changing `src/db/schema.ts`, run `npm run db:generate` and commit the new file in `drizzle/`.
