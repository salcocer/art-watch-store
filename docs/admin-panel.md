# Nanudi admin panel: what it should do

An analysis of the features Nanudi's admin panel needs, why each one matters for this store, and in what order to build them. All three phases are now built: setup and daily use are in [admin.md](admin.md).

## Where things are done today

Without an admin panel, every job happens somewhere different, and some don't happen at all:

| Job | Today | Problem |
| --- | --- | --- |
| Add or edit a watch, price, stock | Edit `src/lib/catalog.ts`, commit, redeploy | Needs a developer for every change |
| See orders | Stripe Dashboard; the webhook only logs them | No order status, no "to paint" or "to ship" list |
| Stock | Set by hand in code | Not lowered after a sale: a one-of-a-kind watch can sell twice |
| Shipping and tracking | Not tracked anywhere | Customers are promised tracking but nothing records it |
| Bespoke commissions | Form is emailed to the shop | Quotes, deposits and progress live in your inbox |
| Contact messages | Emailed to the shop | Nothing is stored or marked as answered |
| Newsletter sign-ups | Emailed to the shop, one by one | Added to a mailing tool by hand |
| Promo codes, refunds, payouts, VAT reports | Stripe Dashboard | Works well; keep it there |
| Blog, homepage slides, policies | Code (`src/content`, `src/i18n`) | Needs a developer |

The admin panel should pull the store's own jobs into one place, and link to Stripe for everything Stripe already does well.

## Principles

1. **Don't rebuild Stripe.** Payments, refunds, disputes, payouts, tax reports, receipts and fraud checks already work in the Stripe Dashboard (and its phone app). The panel shows what it needs from Stripe and links to the payment there.
2. **Build what's unique to Nanudi.** Made-to-order watches, a painting queue, one-of-one pieces, numbered editions and bespoke commissions are what no off-the-shelf dashboard handles.
3. **Usable on a phone at the workbench.** Whoever paints or packs should be able to move an order along without a laptop.
4. **Bilingual content, single-language admin.** Everything customers read has a Spanish and an English field; the panel itself can be in Spanish.
5. **Every change is recorded.** Who changed a price, refunded an order or marked a watch shipped, and when.

## Feature map

Priorities: **P1** before or at launch, **P2** in the first months, **P3** when volume justifies it.

| # | Area | What it's for | Priority |
| --- | --- | --- | --- |
| 1 | [Access and roles](#1-access-and-roles) | Who can log in and what they can touch | P1 |
| 2 | [Home dashboard](#2-home-dashboard) | Today at a glance: what to paint, ship, answer | P1 |
| 3 | [Orders](#3-orders) | Every order, its status, tracking and history | P1 |
| 4 | [Stock and inventory](#4-stock-and-inventory) | No double-selling of unique pieces | P1 |
| 5 | [Production board](#5-production-board) | The painting queue, from paid to packed | P2 |
| 6 | [Products and collections](#6-products-and-collections) | Edit the catalog without code | P2 |
| 7 | [Bespoke commissions](#7-bespoke-commissions) | Requests, quotes, deposits, approvals | P2 |
| 8 | [Inbox](#8-inbox) | Contact messages, stored and answered | P1 |
| 9 | [Customers](#9-customers) | Who buys, how often, and their data rights | P2 |
| 10 | [Shipping and returns](#10-shipping-and-returns) | Labels, tracking, 14-day returns | P1 / P2 |
| 11 | [Marketing](#11-marketing) | Promo codes, newsletter, sales, homepage | P2 |
| 12 | [Content](#12-content) | Blog, pages, FAQ, translations | P3 |
| 13 | [Finance and tax](#13-finance-and-tax) | Revenue, VAT, the €10,000 EU threshold, invoices | P2 |
| 14 | [Analytics](#14-analytics) | What sells, where, and how well checkout converts | P3 |
| 15 | [Notifications](#15-notifications) | Alerts for new orders, low stock, late orders | P1 |
| 16 | [Settings and system health](#16-settings-and-system-health) | Store details, team, Stripe and webhook status | P1 |

---

## 1. Access and roles

**Why:** the panel can refund money and change prices, so it must be locked down, and not everyone needs everything.

**What it does**
- Login with email and a second factor (authenticator app or passkey). No shared passwords.
- Roles:

  | Role | Can |
  | --- | --- |
  | Owner | Everything, including refunds, prices, team and settings |
  | Workshop | See orders, move them through production and shipping, upload finished photos. No refunds, no prices |
  | Support | Inbox, customers, order status. Can request a refund for the owner to approve |

- Invite and remove team members; sessions expire; sign out everywhere.
- The admin lives at `/admin`, is never indexed by search engines, and every request is checked on the server, not just hidden in the menu.

---

## 2. Home dashboard

**Why:** opening the panel should answer "what do I need to do today?" before "how much did we sell?".

**What it shows**

*To do* (each one a link to the filtered list)
- **To paint:** paid orders not started, oldest first, with days left before the promised build time (5–7 business days) runs out. Late ones in red.
- **To ship:** finished orders without tracking.
- **Bespoke requests waiting for a reply**, and quotes waiting for the customer.
- **Unanswered messages.**
- **Low stock:** limited editions with few pieces left, and sold-out watches still featured on the homepage.

*Numbers* (today, 7 days, 30 days, year)
- Revenue (with and without VAT), number of orders, average order value.
- Best-selling watches and collections (Anime, Nature, Shōnen...).
- Sales by country, which also feeds the [EU threshold tracker](#13-finance-and-tax).
- Checkout conversion: sessions started vs. paid (see [Analytics](#14-analytics)).

*Health*
- Test or live mode, and whether the Stripe webhook is receiving events (see [Settings](#16-settings-and-system-health)).

---

## 3. Orders

**Why:** today an order is a payment in Stripe and a line in the server logs. It needs a life of its own: painted, packed, shipped, delivered, sometimes returned.

**List**
- Filters by status, date, country, collection and payment method; search by order number, email or name.
- Columns: order number, date, customer, items (with photos), total, status, days in production.
- Bulk actions: mark as shipped, print packing slips.

**Order statuses**

```
Paid → In production → Ready → Shipped → Delivered
  ↘ Cancelled / Refunded          ↘ Return requested → Returned → Refunded
```

Orders paid with a delayed method (a bank debit, for example) start as *Awaiting payment* and move to *Paid* when Stripe confirms, or *Payment failed* if it doesn't. The site's webhook already receives both events.

**Order page**
- Items with photos, edition number (e.g. *Raijin 7/25*), quantity and price.
- **Gift note**, shown prominently so it isn't missed when packing.
- Shipping address and phone; billing country; payment method; VAT charged.
- **Timeline** of everything that happened: paid, status changes and who made them, emails sent, refunds.
- Internal notes ("customer asked for the box without the price").
- **Actions**
  - Change status (sends the customer an email when it matters: shipped, delivered).
  - Add carrier and tracking number → the customer gets the tracking email.
  - Refund in full or in part. Done through Stripe's API, recorded in the timeline; Stripe adjusts the VAT for refunds automatically.
  - Resend the confirmation email.
  - Open the payment in the Stripe Dashboard.
  - Print a packing slip (with the gift note) and, where needed, an invoice (see [Invoices](#13-finance-and-tax)).

**Where the data comes from:** the Stripe webhook already receives every completed checkout. Instead of only logging it, it should save the order in the store's database (see [Architecture](#architecture)). Stripe stays the record of the *payment*; the database is the record of the *order*.

---

## 4. Stock and inventory

**Why:** this is the most urgent gap. Pieces marked *unique* have a stock of 1, but nothing lowers stock after a sale, and two people can pay for the same one-of-one watch at the same time.

**What it does**
- **Stock per product** (and per base model or variant, if you add any), edited in the panel instead of in code.
- **Reservation during checkout:** when a checkout starts, the pieces are held for that customer. Stripe Checkout Sessions can be given a short expiry (`expires_at`, minimum 30 minutes); when Stripe sends `checkout.session.expired`, the hold is released. While held, the watch shows as unavailable to others.
- **Lowered on payment**, raised again on cancellation or return.
- **Sold out automatically** when stock reaches 0, and taken out of homepage features.
- **Numbered editions:** each sale of a limited edition is assigned the next number (*3/25*), printed on the packing slip and certificate.
- **Made-to-order products** (no stock limit) instead show their production backlog, so you can pause sales when the queue gets too long.
- **Stock history:** every change with a reason (sale, return, manual correction, damaged).
- **Materials (optional, P3):** base watches (leather, steel), straps and boxes, with a warning when you're running low on the parts needed for open orders.

---

## 5. Production board

**Why:** each watch passes through hands before it ships. A board makes that visible, keeps the promised build time honest, and lets more than one person work without asking "where is order 1042?".

**What it does**
- Kanban columns, tuned to how you actually work, for example:

  ```
  Queue → Design/sketch → Painting → Varnish and drying → 24 h test → Packed
  ```

- Each card: order number, watch, dial artwork, base model, due date, gift note flag, assignee.
- Drag cards between columns from a phone; each move is written to the order timeline.
- **Due dates** from the payment date plus build time; cards turn amber and red as they approach and pass it.
- **Photo of the finished watch** uploaded from the card. It can be emailed to the customer ("your watch is ready"), kept as proof of condition before shipping, and offered to the catalog as a real product photo to replace the mockups.
- Workload view: how many watches each person has in progress this week.

---

## 6. Products and collections

**Why:** every new watch, price change or photo today needs a developer and a deploy.

**Products**
- Create, edit, duplicate and archive. Draft and published states, with a preview link before publishing.
- Fields, matching today's catalog: name, URL slug, type (watch, strap, case), collection, tags (unique, limited, for her), badges (new, sold out), price, *compare at* price for sales, stock or made-to-order, edition size, Spanish and English tagline and description.
- **Base model** (leather, steel...) and the tax code that goes with the type (Watches, General goods), so Stripe Tax stays correct without anyone remembering codes.
- **Photos:** upload, reorder, crop to square, automatic resizing to the sizes in `docs/images.md`. Alt text in both languages.
- **Mockup generator:** upload a dial artwork, pick a base model, get the product photo, the way the Anime and Nature examples were made. A quick way to list new designs before the real watch is photographed.
- Bulk edits: change prices by a percentage, add a collection to many products, start or end a sale.
- **Rights check field** for artwork: where the artwork comes from and whether you have the right to sell it (your own, commissioned, licensed). It's cheap to record when adding a design, and expensive to work out after a complaint.

**Collections**
- Create and edit collections (title, description, banner, both languages), choose which products are in them (by theme, tag or by hand), and their order on the homepage and in the menu.

**When saving**, the public site updates within seconds, without a redeploy (see [Architecture](#architecture)).

---

## 7. Bespoke commissions

**Why:** commissions are the most valuable orders and the ones with the most back-and-forth: a quote, a deposit, a sketch to approve, the final payment. Today all of it lives in an email thread.

**Pipeline**

```
New request → Quote sent → Deposit paid → Sketch sent → Sketch approved → Painting → Balance paid → Shipped
                     ↘ Declined / expired
```

**What it does**
- Requests from the bespoke form land here, with name, email, phone, base model, message and any reference images.
- **Quote builder:** price, deposit percentage, build time, notes. Sending it creates a Stripe Payment Link or Invoice with tax turned on, and emails it in the customer's language.
- Deposit and balance payments are recognised by the webhook and move the commission forward automatically.
- **Sketch approval:** upload the sketch; the customer gets a private link to approve it or ask for changes, and every round is kept.
- Message history with the customer on the commission.
- Once approved, the commission appears on the [production board](#5-production-board) like any other order.
- **Rights note:** a commission based on a customer's own idea is different from one copying an existing character. Record which it is.

---

## 8. Inbox

**Why:** contact messages are emailed and forgotten; nothing shows what's been answered.

**What it does**
- Messages from the contact form are saved (as well as emailed), with status: new, answered, closed.
- Reply from the panel (sent by email through Resend, which the site already uses), with the reply kept on the message.
- If the sender has orders, they're linked.
- Saved replies for frequent questions (shipping times, care, returns), in both languages.
- Spam filtering and a rate limit on the form.

---

## 9. Customers

**Why:** to recognise repeat buyers and answer "what did I order?", and because customers' data comes with legal duties.

**What it does**
- One page per customer, built from their orders: name, email, phone, country, orders, total spent, first and last order, newsletter status, notes.
- Search and filters (country, number of orders, spend).
- **Data rights under the GDPR:** export everything held about a person, and delete or anonymise it on request (keeping what tax law requires you to keep, such as invoices).
- Note: checkout currently treats every buyer as a guest. Turning on customer creation in Stripe Checkout would link repeat purchases automatically.

---

## 10. Shipping and returns

**Shipping (P1)**
- Carrier and tracking number per order, with the tracking email to the customer (already promised on the site).
- Packing slip with the gift note, edition number and care card.
- **P2:** connect a shipping service (for example Packlink, Sendcloud or Correos) to buy labels and import tracking automatically, and see delivery status.

**Returns (P2)**
- The site promises 14-day returns on non-personalised pieces. The panel needs:
  - A return request (from the customer's email or a form) linked to the order, checked against the 14 days and against whether the item was personalised.
  - Statuses: requested → approved → received → refunded (or rejected, with a reason).
  - Refund through Stripe when the watch arrives back, and stock put back if it's resellable.

---

## 11. Marketing

**What it does**
- **Promo codes:** create and switch off discount codes (percentage or amount, expiry, single use, minimum order) through Stripe's Promotion Codes API, and see how often each is used. The 10% newsletter discount the site promises needs one.
- **Newsletter:** the list of subscribers with sign-up date and consent, CSV export, or a direct connection to the mailing tool you choose. Removes the "one email per sign-up" step.
- **Sales:** start and end a sale (the *compare at* price) for a collection or a selection, with optional start and end dates. The gift-season sale works this way already.
- **Homepage:** edit the hero slides, featured product and banners in both languages, instead of editing translation files.
- **Abandoned checkouts (P3):** see checkouts that expired unpaid. Emailing those customers needs their consent; check what you collect before turning it on.

---

## 12. Content

**What it does**
- **Blog:** write, edit and schedule posts in Spanish and English, with a cover image and preview.
- **Pages:** about, FAQ, shipping and the legal pages (returns, privacy, terms), with version history, so you can see what the terms said on the date of an order.
- **Translations:** the site's interface text in both languages, with missing translations flagged.

This is P3: content changes less often than orders and products, and a headless CMS can cover it well (see [Build or buy](#build-or-buy)).

---

## 13. Finance and tax

**Why:** the Stripe Dashboard has the raw numbers. The panel should turn them into the few figures you actually need, and watch the VAT rule that affects Nanudi most.

**Revenue**
- Gross sales, refunds, net sales, VAT collected, Stripe fees and payouts, per month, with CSV export for your accountant (*gestor*).

**VAT**
- VAT charged per country and per month, matching Stripe Tax's reports. With Adaptive Pricing on, VAT is reported in euros (the price currency) even when the customer paid in złoty or kronor, so the panel should show euros too.
- **€10,000 EU threshold tracker.** Nanudi's Stripe registration uses the *small seller* scheme: Spanish VAT on every EU sale. That only holds while total sales to consumers in *other* EU countries stay under €10,000 per calendar year. The panel shows the running total for the year and warns at, say, 70% and 90%, so you have time to register for OSS and change the Stripe registration before you cross it. Stripe also monitors thresholds under **Tax → Registrations**, but having the number on the home screen makes it hard to miss.

**Invoices**
- Customers (especially businesses) may ask for an invoice (*factura*). The simplest route is letting Stripe generate them (Stripe Invoicing, or invoices created from Checkout; check which work with the embedded form), or your accounting software.
- If the panel ever issues invoices itself, Spain's **Verifactu** rules for invoicing software apply. Their start dates have already been postponed once, so confirm the current dates with your *gestor*. Generating invoices outside the panel avoids building that.

---

## 14. Analytics

**What it shows**
- **Funnel:** product views → added to cart → checkout started → paid, by week. A drop between "checkout started" and "paid" points at the payment page; a drop before it points at prices or product pages.
- **Products:** views, add-to-cart rate and sales per watch, to see which designs attract attention but don't sell, and which sell without being featured.
- **Sources:** where buyers come from (Instagram, TikTok, search, newsletter).
- **Checkout:** the embedded form is tagged `custom_embedded_web_0001`, so Stripe's Dashboard can report its conversion separately.

Traffic numbers can come from a privacy-friendly analytics tool (for example Vercel Web Analytics); sales come from the orders in the database.

---

## 15. Notifications

**What it does**
- New order, new bespoke request, new message: email, and optionally a phone notification (WhatsApp, Telegram or push).
- Warnings: order close to or past its build time, low stock on a limited edition, payment failed after checkout, a refund or a dispute opened in Stripe, webhook not receiving events, EU threshold approaching.
- Each person chooses which alerts they get.

---

## 16. Settings and system health

**Store settings** (today in the `STORE` constant in code)
- Name, contact email, WhatsApp, social links.
- Build time, return days, shipping price and the countries you ship to.
- Default language, currency.

**Team**
- Members, roles, invitations, and the **audit log**: who did what and when (refunds, price changes, deletions, status changes).

**System health**
- Stripe mode (test or live) and account, shown clearly so nobody mistakes test orders for real ones.
- **Webhook status:** time of the last event received and any failed deliveries. If orders stop arriving here, this is the first thing to check.
- Email sending status (Resend).
- Backups of the database, and when the last one ran.

---

## Architecture

The panel needs pieces the site doesn't have yet:

| Need | Why | Suggested option |
| --- | --- | --- |
| **Database** | Orders, stock, commissions, messages, products and the audit log need to be stored and edited | Postgres (for example Neon or Supabase, both work with Vercel) with a typed query layer such as Drizzle |
| **Login** | Admin accounts, two-factor, roles | A hosted auth service (for example Clerk) or Auth.js |
| **File storage** | Product photos, finished-watch photos, sketches, reference images | Vercel Blob or S3-compatible storage |
| **Webhook that saves** | The existing Stripe webhook writes orders to the database instead of only logging them, safely when Stripe sends an event twice or out of order | Extend `src/app/api/stripe/webhook/route.ts` |
| **Catalog from the database** | So edits in the panel reach the site without a deploy | The site reads products from the database and is refreshed when the panel saves (on-demand revalidation in Next.js) |
| **Wider Stripe permissions** | Refunds, promo codes and payment links from the panel | Add those permissions to the restricted live key |

**Main data tables:** products, product photos, collections, stock movements, checkout reservations, orders, order items, order events (the timeline), shipments, returns, bespoke commissions, quotes, messages, customers, newsletter subscribers, team members, audit log.

### Build or buy

| Option | Good for | Trade-off |
| --- | --- | --- |
| **Custom `/admin` in this Next.js app** | Orders, production board, stock, commissions: the parts unique to Nanudi | You build and maintain it |
| **Headless CMS** (for example Payload, which runs inside Next.js, or Sanity) | Products, collections, blog, pages and translations, with editing screens included | Another system to learn; orders and production still need custom screens |
| **Stripe Dashboard** | Payments, refunds, disputes, payouts, tax reports, promo codes | Not for production, stock or commissions |
| **Moving to Shopify** | Orders, stock, shipping and an app store out of the box | Replaces the site you've built and the Stripe setup; monthly fees; bespoke and production flows still need apps or workarounds |

**Recommendation:** a custom panel for orders, stock, production and commissions, since that's where Nanudi differs from a standard shop. Keep Stripe's Dashboard for money. Decide on a CMS for products and content when you get to phase 2; check that whichever you pick supports this project's Next.js version first.

### Security checklist

- Two-factor login for everyone; roles checked on the server for every action.
- Admin pages excluded from search engines and from the public site's caching.
- Refunds and price changes recorded in the audit log, with refunds above an amount needing the owner.
- Stripe keys only on the server; the restricted key gets only the permissions the panel uses.
- Webhook signature verified (already done) and events processed once, even if Stripe resends them.
- Daily database backups, and a tested way to restore them.
- Customer data access limited by role; exports logged.

## Roadmap

**Phase 1: before or at launch**
1. Database, admin login and roles.
2. Webhook saves orders; order list and order page with statuses, tracking numbers and the tracking email.
3. Stock lowered on payment and reserved during checkout, so unique pieces can't sell twice.
4. Inbox for contact messages; newsletter subscribers stored.
5. Home dashboard "to do" lists; new-order and late-order notifications.
6. Settings page with Stripe mode and webhook health.

**Phase 2: first months**
1. Product and collection editor with photo upload and the mockup generator.
2. Production board with due dates and finished-watch photos.
3. Bespoke pipeline with quotes, deposits and sketch approval.
4. Promo codes, sales and homepage editing.
5. Finance page with the EU threshold tracker and accountant export.
6. Returns, and a shipping-service connection for labels.

**Phase 3: as you grow**
1. Blog, pages and translation editing.
2. Analytics funnel and product performance.
3. Materials inventory, abandoned checkouts, customer segments.

## Questions to answer before building

1. **Who will use it?** Just you, or painters and support too? That decides how much the roles matter in phase 1.
2. **How many orders a month do you expect** in the first year? Under ~50, spreadsheets plus Stripe might cover phase 1; above that, the panel pays off quickly.
3. **Are dials painted by hand, printed, or both?** It changes the production steps and what the site can claim.
4. **Do you need to issue invoices,** and does your *gestor* already use accounting software that could take them?
5. **Which carrier** will you ship with, and do you want labels from the panel?
6. **Which mailing tool** for the newsletter?
7. **Deposit for commissions:** what percentage, and is it refundable after the sketch is approved?
