# To do

Everything left before nanudi.com opens on the new site, in order, then what makes the shop look and run like a professional business. How things work: [README.md](README.md).

**You** = accounts, dashboards, decisions. **Claude** = code, commands, checks.

## Where things stand (checked 2026-12-16)

| | State |
|---|---|
| **Site** | ✅ Live in Stripe test mode at **https://nanudi.es** (`www.nanudi.es` redirects there; the workers.dev address still works). Every page in both languages, checkout and a test purchase checked live |
| **nanudi.es** | ✅ The shop's address until nanudi.com moves. Registered at GoDaddy (bought 2026-12-15), nameservers `eve`/`harlan.ns.cloudflare.com`, zone active on Cloudflare; `nanudi.es` and `www.nanudi.es` are custom domains of the `nanudi` Worker (`routes` in `wrangler.jsonc`); `files.nanudi.es` is the R2 bucket's domain; Email Sending enabled (SPF/DKIM on `cf-bounce`, `_dmarc` `p=reject`). No MX yet: `team@nanudi.es` can't receive until Email Routing is set up |
| **Cloudflare** | ✅ Workers Paid. D1 `nanudi-db` (all migrations applied; 16 products, 15 published; 1 test order) and `nanudi-next-tags`; R2 `nanudi-uploads` and `nanudi-next-cache`; the five secrets; Cron Trigger at 07:00 UTC |
| **Automatic deploys** | ✅ Repository connected (production branch `main`; every push to `main` deploys); build and runtime variables set; first build deployed and checked 2026-12-14; previews build and upload |
| **Admin** | ✅ Owner account created, two-factor on. Team not invited yet |
| **nanudi.com** | ❌ Not on Cloudflare. Bought through Shopify on 2026-12-03 (registrar Tucows, DNS on Shopify's `ns-cloud-b1…b4.googledomains.com`), expires 2027-12-03. Shopify doesn't allow other nameservers and the 60-day lock ends ~2027-02-01, so it can't move before then. Website on Shopify. No mailboxes: the MX points to Shopify's email forwarding (`hostedemail.com`). The site's email is on nanudi.es, so nothing here blocks it |
| **Email** | 🟡 Sends from `Nanudi <team@nanudi.es>` (nanudi.es onboarded in Email Sending 2026-12-16). Receiving `team@nanudi.es` needs Email Routing (step 3). Forms are also saved in the panel |
| **Stripe sandbox** | ✅ Test webhook to `https://nanudi.es/api/stripe/webhook` with the six events; Spain VAT registration ("small seller"); cards, Klarna, PayPal, Bizum, Link, Apple Pay on. Preset tax code left as is (every product and checkout sets its own); 🟡 no promotion codes; Apple Pay / Google Pay domain only `checkout.stripe.com` |
| **Stripe live** | ❌ Not checked: only the sandbox is connected to Claude. Assume not activated |
| **CI** | ✅ 88 unit, 27 smoke and 15 browser tests on every push |

---

## 1. Automatic deploys ✅

- [x] **You:** Workers & Pages → `nanudi` → Settings → Build → Variables and secrets → add `NEXT_PUBLIC_SITE_URL` = `https://nanudi.es` (was the workers.dev address until 2026-12-16) and `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` = the `pk_test_…` key from `.env.local`. Add the same two under Settings → Variables and Secrets (runtime). **Before any push**: without them the build still deploys, but the payment form breaks and links point to `localhost`.
- [x] **You:** Settings → Builds → Previews Base: build command `npx opennextjs-cloudflare build`, preview command `npx opennextjs-cloudflare upload`.
- [x] **Claude:** push, then check the first build: migrations step (the token needs D1 Edit), the deploy, and the live site (pages, checkout, Ajustes → Sistema).

## 2. Domain: nanudi.com from Shopify to Cloudflare (from ~2027-02-01)

nanudi.com was bought through Shopify on 2026-12-03. Shopify doesn't let you change the nameservers of a domain it registered, and Cloudflare Registrar only takes domains already on Cloudflare's nameservers, so there's no direct Shopify → Cloudflare transfer. A .com also can't change registrar for 60 days after purchase (an ICANN rule, at every registrar): nanudi.com can move from about **2027-02-01**. Until then the new site runs on nanudi.es; do steps 6 and 7 meanwhile. ([Shopify](https://help.shopify.com/en/manual/domains/managing-domain-ownership/transferring-shopify-domains), [Cloudflare](https://developers.cloudflare.com/registrar/get-started/transfer-domain-to-cloudflare/))

Changes nothing visible: the website stays on Shopify until step 8.

**Now:**
- [ ] **You:** Shopify → Settings → Domains → nanudi.com: auto-renew **on**, and the registrant contact details correct. Editing the contact details restarts the 60-day lock, so do it now or not at all.

**From ~2027-02-01:**
- [ ] **You:** pick a registrar that lets you set nameservers (Porkbun, Namecheap…) and make an account there.
- [ ] **You:** Shopify → Settings → Domains → nanudi.com → Transfer → get the **authorization code**. Start the transfer at the new registrar with it (costs about one year's renewal, added to the term). Up to 7 days.
- [ ] **You:** as soon as it arrives: Cloudflare → Add a domain → `nanudi.com` (Free plan). Cloudflare copies the DNS records. Check these are in the list before going on, or the shop or the email stops:
  - `@` A → `23.227.38.73` and `www` CNAME → `shops.myshopify.com` (Shopify)
  - MX `1 mx.nanudi.com.cust.b.hostedemail.com` and TXT `v=spf1 include:_spf.hostedemail.com ~all` (Shopify's forwarding): these get replaced in step 3 by Cloudflare Email Routing or the mailbox provider's records
  - TXT on `_dmarc` → `v=DMARC1; p=none`
  - **Claude** can compare Cloudflare's list with the live records before you switch.
- [ ] **You:** at the new registrar → nanudi.com → nameservers → the two Cloudflare shows. Can take a few hours; Cloudflare emails you when it's active.
- [ ] **You:** turn on **DNSSEC** (Cloudflare → DNS → Settings, then add the DS record at the new registrar).
- [ ] **You (optional, 60 days after the transfer):** transfer the registration to Cloudflare Registrar (at cost, no markup, renewals in the same account). Keep auto-renew on wherever it stays.

## 3. Email

The site's email is on **nanudi.es** (2026-12-16): `team@nanudi.es` is the shop's inbox (`CONTACT_TO`), the sender (`CONTACT_FROM`) and the address on the site and policies.

- [x] **Claude:** `npx wrangler email sending enable nanudi.es`. Cloudflare added its sending records (SPF/return path on `cf-bounce.nanudi.es`, DKIM, `_dmarc` `p=reject`).
- [ ] **You:** decide how the team reads **`team@nanudi.es`** and set it up now; until then, mail to it bounces:
  - **Forwarding only (free):** Cloudflare → nanudi.es → Email → Email Routing → enable (adds the MX records) → custom address `team@` → the team's own inboxes (each one confirms a verification email). Customers' emails arrive; replies go out from the admin panel (Mensajes), which sends as `team@`.
  - **Real mailboxes** (Google Workspace, Zoho Mail, iCloud+, Fastmail…), if the team wants to write as `@nanudi.es` from their mail apps. Same as step 10's business email: do both at once. Add the provider's MX and SPF in Cloudflare DNS (SPF merged with Cloudflare's sending, one record).
- [x] **Sender:** `Nanudi <team@nanudi.es>` (`CONTACT_FROM` in `wrangler.jsonc`), the same address as the shop's inbox, so customers who reply to it directly reach the team.
- [ ] **You (optional):** verify the team's own inboxes as destination addresses in Email Service: emails to them are then free and outside the daily limit.
- [ ] **You:** a test order on nanudi.es ([README.md → Test mode](README.md#test-mode)); **Claude** checks the order, the webhook and the logs. Then a test email to `team@nanudi.es` from another account: it should reach `csaavpopos@gmail.com`.
- [ ] **Claude** (after Email Routing): send each email once on nanudi.es: order confirmation, contact form, bespoke request, message reply, team invitation, commission quote / sketch / message, "your watch is finished", shipping with tracking, a team alert. Check each arrives, isn't in spam, and its links work.
- [ ] **Claude:** check deliverability with a mail tester (SPF, DKIM and DMARC pass), then **You:** after two weeks of clean DMARC reports, tighten `_dmarc` to `v=DMARC1; p=quarantine; rua=mailto:…`.

## 4. Photos on files.nanudi.es

- [x] **Claude:** R2 → `nanudi-uploads` → custom domain `files.nanudi.es` (2026-12-16).
- [x] **Claude:** `UPLOADS_PUBLIC_URL=https://files.nanudi.es` (`wrangler.jsonc` → `vars`); a test file loads from there.
- [ ] **Claude:** upload a photo in the admin panel and check it's saved and shown from `files.nanudi.es`.

## 5. The team

- [ ] **You:** invite the team (Ajustes → Equipo) with the right roles: the role decides what they can do and which alert emails they get.
- [ ] **You:** keep a second owner account (or a written recovery plan): only an owner can reset someone's two-factor.

## 6. Decisions and content ← now (these take the longest)

- [ ] **Rights to the artwork.** The biggest risk. The Anime collection uses other companies' characters and downloaded fan art, and every product's rights field says "Sin comprobar". Decide per design: own art, commissioned with rights, licensed, or removed. Unlicensed characters can lead to takedowns and to Stripe closing the account.
- [ ] **Terms of service** say "We don't reproduce protected characters or trademarks without their owners' permission", which the Anime collection contradicts today. Make them match the rights decision.
- [ ] **VAT scheme:** confirm with your *gestor*: Spain "small seller" now, OSS above €10,000 a year of EU cross-border sales to consumers.
- [ ] **"Hand-painted, no prints or stickers"** is on every product page. If any dial is printed, change the claim (Contenido → Textos) or the descriptions.
- [ ] **Promises on the site:** build time (5–7 days), 24-hour test, 2-year warranty, free first battery, free EU shipping, 14-day returns, support hours. Keep only what you offer.
- [ ] **Newsletter 10% discount:** create the code (Marketing → Códigos de descuento, in test and live mode) or remove the promise. There's none in Stripe yet.
- [ ] **Aviso legal** (`/policies/legal-notice`): fill in the owner's name, NIF and address (Contenido → Páginas legales). Spanish law (LSSI) requires them.
- [ ] **Legal pages** (shipping, returns, terms, privacy, Aviso legal) are templates: have them reviewed.
- [ ] **Products:** final names, prices and stock for every watch. Publish or keep as draft the one unpublished product (Aozora).
- [ ] **Real photos** of the real watches (Productos → Fotos), collections, hero slides and page headers. The base watch photos in `assets/mockups/` are other sellers' photos: fine for mockups only.
- [ ] **Store details** (Ajustes → Tienda): WhatsApp number, Instagram, TikTok and YouTube links, production stages.
- [ ] **Bespoke gallery:** real examples with photos, or remove them.
- [ ] **Materials:** add base watches, straps and boxes in Stock y materiales and link them to products, so they're deducted on each sale.

## 7. Stripe live mode ← now

Everything here is set separately in live mode: nothing carries over from the sandbox.

- [ ] **You:** activate the account: business details, identity, bank account for payouts. Can take days: start early.
- [ ] **You:** **branding** (Settings → Branding): logo, icon, brand color `#40bec1`. It shows on receipts, the payment page and Stripe's emails.
- [ ] **You:** **public details** (Settings → Public details): statement descriptor `NANUDI` (what appears on the buyer's bank statement; the sandbox shows `NANUDI SANDBOX`), support email, phone and `https://nanudi.com`.
- [ ] **You:** **tax:** head office with the full business address (the sandbox has only "Spain"); Spain registration with the scheme from step 6, plus OSS if it applies. The preset tax code can stay: the site sets each product's own code.
- [ ] **You:** **payment methods:** cards, Apple Pay, Google Pay, Link, PayPal (link the PayPal business account), Bizum (may need approval), Klarna. Turn off the ones that don't fit a European shop (the sandbox also has Pix, WeChat Pay, Kakao Pay, Naver Pay, Payco, Samsung Pay, Satispay…).
- [ ] **You:** **payment method domains:** add `nanudi.com` and `www.nanudi.com`, or Apple Pay and Google Pay don't show on the site.
- [ ] **You:** **customer receipts** on (Settings → Customer emails → Successful payments and refunds). The site doesn't send its own.
- [ ] **You:** **email alerts** for failed webhooks and disputes (your profile → Communication preferences).
- [ ] **You:** **two-factor** on every Stripe login.
- [ ] **Claude:** live webhook `https://nanudi.com/api/stripe/webhook` with the six events; a restricted live key with the permissions in the README; set `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` as secrets and the `pk_live_…` key as build and runtime variable; rebuild.

## 8. Launch: nanudi.com moves from Shopify to Cloudflare

- [ ] **Claude:** merge `cloudflare_deploy` into `main`. **You:** Settings → Build → production branch `main`.
- [ ] **You:** turn off the old Vercel project that deploys `main`, so it doesn't redeploy the old site.
- [ ] **Claude:** set `NEXT_PUBLIC_SITE_URL=https://nanudi.com` (build and runtime) and rebuild.
- [ ] **You:** Worker → Domains & Routes → add `nanudi.com` as a custom domain. Cloudflare replaces the Shopify A record; from that moment visitors see the new site.
- [ ] **You:** add `www.nanudi.com` too, with a redirect rule `www` → `https://nanudi.com` (301), and remove the Shopify `www` CNAME.
- [ ] **Claude + You:** the final checks (step 9), then cancel Shopify. Before cancelling, export anything you want to keep from it (orders, customers, product texts) and set up redirects for old Shopify addresses that still get visits or links (Cloudflare → Rules → Redirect Rules; Shopify uses the same `/products/…` and `/collections/…` paths, so the ones with the same name already match).

## 9. Final checks (on nanudi.com, before announcing it)

- [ ] **Ajustes → Sistema** shows ✅ on every row (Stripe in live mode, webhook receiving, email, photos).
- [ ] **One real purchase** with your own card: it appears in Pedidos and in Stripe, stock goes down, the VAT and the receipt are right. Then refund it from the order page.
- [ ] **On a real phone:** browsing, the payment page with Apple Pay / Google Pay, the production board and an order page.
- [ ] **Forms:** contact, bespoke request and newsletter sign-up arrive in the panel and by email.
- [ ] **Uploads:** a product photo, a sketch and a homepage image save to R2 and load from `files.nanudi.com`.
- [ ] **Share preview:** paste `https://nanudi.com` into WhatsApp: image and title show.
- [ ] **Search:** add the site to Google Search Console (Cloudflare can add the verification record), submit `https://nanudi.com/sitemap.xml`. Also Bing Webmaster Tools (it can import from Search Console).
- [ ] **Clean up test data:** test order #1 and anything else made while testing; delete the test-mode webhook (now on nanudi.es).

## 10. Looking professional

- [ ] **Two-factor on every account** that could take the shop down: Cloudflare, Stripe, GitHub, Shopify, then the new registrar (or Cloudflare Registrar), the email provider (step 3), the PayPal business account. Store the recovery codes somewhere safe and shared with a second person.
- [ ] **Business email for everyone** on nanudi.com (`nombre@nanudi.com`), with the same signature (name, role, website, Instagram).
- [ ] **Google Business Profile** for Nanudi (shop or online-only), with the website, photos and opening/support hours. Helps with "nanudi" searches and reviews.
- [ ] **Same name, logo and links everywhere:** Instagram, TikTok, YouTube bios point to `https://nanudi.com`; the site's footer links back to them.
- [ ] **Reviews:** decide how to collect them (Google reviews, or a section on the site later), and ask the first customers.
- [ ] **Packaging and inserts:** card with the care instructions, warranty and return policy matching the site's promises.
- [ ] **Alerts when something breaks:** Cloudflare → Notifications (Worker errors, usage), and consider error tracking (Sentry or similar): nothing tells you today if checkout starts failing, apart from no orders arriving.
- [ ] **Uptime check** on `https://nanudi.com` and `/checkout` (for example UptimeRobot, free), emailing the team.
- [ ] **Backups beyond 30 days:** D1 Time Travel keeps 30 days. Export the database monthly (`npx wrangler d1 export nanudi-db --remote --output=…`) and keep the files outside Cloudflare.

## 11. First weeks after launch

- [ ] The daily job ran (Avisos, or the Worker's Cron Trigger log), no errors in the Worker's logs, Stripe's webhook page is clean.
- [ ] Images → Usage after the first week (5,000 transformations a month included).
- [ ] Watch the €10,000 EU threshold (Finanzas, and Stripe → Tax → Registrations).

## 12. Not built yet (after launch)

- [x] **More automated tests:** the webhook (signatures, duplicates, retries, expiry, delayed payments, refunds, out of order), refunds from the order page, and commission deposits and balances (`tests/unit/webhook`, `refunds`, `commissions`).
- [ ] **Shipping labels:** connect a shipping service (Packlink, Sendcloud or Correos) once you choose a carrier. Tracking numbers and emails already work.
- [ ] **Invoices** (*facturas*): issue them from Stripe or your accounting software. Building them into the panel would bring in Spain's Verifactu rules.
- [ ] **Business buyers:** turn on VAT number collection (`tax_id_collection`) so EU businesses get the reverse charge and a proper invoice.
- [ ] **Commission refunds:** the order page refunds the deposit; refund a balance payment from the Stripe Dashboard.
- [ ] **Stripe fees:** some payment methods report them after payment, so Finanzas can undercount fees. A small job could fill them in later.
- [ ] **Customer accounts** (order history) and **abandoned-checkout emails** (need prior marketing consent).
- [ ] **Policy page tables** can't be edited in the panel yet.

## 13. Housekeeping

- [x] `marketing/` (224 MB of source images) is in `.gitignore`. **You:** keep a copy in Google Drive or similar: it's only on this computer.
- [ ] `.env.local` holds a local test admin account and the local Stripe webhook secret: development only, never in a deploy folder.
