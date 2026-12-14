# Next steps

Where Nanudi stands and what comes next, in order. Updated 2026-12-14.

## Where we are

- **The site runs on Cloudflare**, in Stripe **test mode**: https://nanudi.alealcocer08.workers.dev (branch `cloudflare_deploy`).
- **Database:** Cloudflare D1 (`nanudi-db`). **Photos:** R2 (`nanudi-uploads`). **Daily job:** Cron Trigger at 07:00 UTC.
- **Checked live:** every page in both languages, images, checkout, and a test purchase (order #1, paid, webhook received).
- **Tests:** 62 unit, 27 smoke and 15 browser tests pass on every push (GitHub Actions).
- **nanudi.com** is still the Shopify shop. Its DNS is at Squarespace Domains (formerly Google Domains) and its email (`hola@nanudi.com`) runs through hostedemail.com.

Who does each step: **you** (accounts, dashboards, decisions) or **Claude** (code, commands, checks).

---

## 1. Emails ← now

So the team hears about the website and the products, and customers get their updates.

**What the site sends:**

| Email | To | When |
|---|---|---|
| Contact form and bespoke requests | The shop inbox (`CONTACT_TO`) | Someone writes |
| New order, payment failed, dispute | The team (by role) | Stripe confirms |
| Late orders, sold-out pieces, EU VAT threshold | The team | The daily job finds one |
| Team invitations | The new member | Ajustes → Equipo |
| Shipping with tracking, "your watch is finished" | The customer | From the order page |
| Commission quote, sketch, messages | The customer | From the commission page |
| Payment receipt | The customer | Sent by **Stripe**, not the site |

**How: Cloudflare Email Service** (recommended), part of the Workers plan: 3,000 emails a month included, then $0.35 per 1,000; emails to your own verified addresses are free. No extra account or API key. It needs nanudi.com's DNS on Cloudflare, which launch needs anyway.

- [ ] **1a. You: add nanudi.com to Cloudflare.** Dashboard → Add a domain → `nanudi.com` (Free plan for the domain is fine). Cloudflare copies the current DNS records. **Before going on, check these are in the list**, or the shop or the email stops working:
  - `@` A record → `23.227.38.73` (Shopify) and `www` CNAME → `shops.myshopify.com`
  - MX → `mx.nanudi.com.cust.b.hostedemail.com` (priority 1)
  - TXT → `v=spf1 include:_spf.hostedemail.com ~all`
  - Claude can compare the list with the live records before you switch.
- [ ] **1b. You: switch the nameservers** at Squarespace Domains to the two Cloudflare shows. Nothing visible changes; it can take a few hours.
- [ ] **1c. Claude: turn on Email Sending for nanudi.com** (`wrangler email sending enable nanudi.com`): Cloudflare adds its sending records (on `cf-bounce.nanudi.com`, so the hostedemail inbox is unaffected).
- [x] **1d. Claude: switch the site's email code to Cloudflare** (the `EMAIL` binding in `wrangler.jsonc`), with tests. Checked in Cloudflare's local runtime: the contact form's email goes from `Nanudi <hola@nanudi.com>` to `team@nanudi.com`.
- [x] **1e. Addresses:** the shop's inbox is **`team@nanudi.com`** (`CONTACT_TO`), the sender **`Nanudi <hola@nanudi.com>`** (`CONTACT_FROM`), both in `wrangler.jsonc` → `vars`.
  - [ ] **You:** make sure `team@nanudi.com` exists as a mailbox or alias at hostedemail.com, or emails to it bounce.
  - [ ] **You (optional):** verify the team's inboxes as destination addresses in Email Service: sending to them is then free and outside the daily limit.
- [ ] **1f. Claude: deploy and test** each email above on the workers.dev site.


## 2. Your admin account

- [ ] **You:** open https://nanudi.alealcocer08.workers.dev/admin/setup, create the owner account with the setup code (in the chat), set up two-factor.
- [ ] **You:** invite the team (Ajustes → Equipo); each person's role decides which alert emails they get.

## 3. Automatic deploys from GitHub

- [ ] **You:** Workers & Pages → `nanudi` → Settings → Build → connect `salcocer/art-watch-store` (branch `cloudflare_deploy` for now). Commands and build variables: CLOUDFLARE_DEPLOY.md, step D1–D2.
- [ ] **Claude:** check the first automatic deploy. From then on, every push deploys.

## 4. Photos on files.nanudi.com

- [ ] **You** (after 1b): R2 → `nanudi-uploads` → Settings → Custom domain → `files.nanudi.com`.
- [ ] **Claude:** set `UPLOADS_PUBLIC_URL=https://files.nanudi.com` and check uploads load from there.

## 5. Content and decisions (GO_LIVE.md, sections 1–2)

- [ ] **You:** rights to the artwork (the biggest risk), the Terms page, the VAT scheme with your *gestor*, the claims on the site.
- [ ] **You:** Aviso legal details (name, NIF, address), legal review, final products, prices and stock, real photos, store details.

## 6. Stripe live mode (GO_LIVE.md, section 4)

- [ ] **You:** activate the Stripe account (can take days: start early), tax registration, payment methods, Apple Pay / Google Pay domain.
- [ ] **Claude:** live webhook for nanudi.com, live keys as Worker secrets, then a real purchase and refund with you.

## 7. Launch: nanudi.com moves from Shopify to Cloudflare

- [ ] **Claude:** merge `cloudflare_deploy` into `main`; GitHub deploys switch to `main`.
- [ ] **Claude:** rebuild with `NEXT_PUBLIC_SITE_URL=https://nanudi.com`.
- [ ] **You:** Worker → Domains & Routes → add `nanudi.com` and `www.nanudi.com`. From that moment visitors see the new site.
- [ ] **Both:** the checks in GO_LIVE.md section 5. Cancel Shopify only after.

## 8. First days after launch

- [ ] The daily job ran (Ajustes → Avisos), no errors in the Worker's logs, Stripe's webhook page is clean, Cloudflare Images usage is fine.
- [ ] Clean up the test data: test order #1, the test-mode Stripe webhook.

---

More detail: [CLOUDFLARE_DEPLOY.md](CLOUDFLARE_DEPLOY.md) (hosting) · [GO_LIVE.md](GO_LIVE.md) (launch checklist) · [ARCHITECTURE.md](ARCHITECTURE.md) (how it all works).
