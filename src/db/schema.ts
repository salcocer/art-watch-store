// The store's database: admin accounts, the catalog, orders, stock, commissions,
// messages and content. Money is stored in cents of the store currency (EUR).
// After changing this file, run `npm run db:generate` to write a migration.

import { sql } from "drizzle-orm";
import { boolean, date, index, integer, jsonb, pgTable, primaryKey, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";

type L = { es: string; en: string };
const now = () => timestamp({ withTimezone: true }).notNull().defaultNow();
const at = () => timestamp({ withTimezone: true });

/* ───────────── Admin accounts ───────────── */

export type Role = "owner" | "workshop" | "support";

export const adminUsers = pgTable("admin_users", {
  id: serial().primaryKey(),
  email: text().notNull().unique(),
  name: text().notNull(),
  role: text().$type<Role>().notNull(),
  passwordHash: text().notNull(),
  totpSecret: text(),
  totpEnabled: boolean().notNull().default(false),
  /** Notification types this person gets by email. */
  notify: jsonb().$type<string[]>().notNull().default(sql`'["order","commission","message","alert"]'::jsonb`),
  createdAt: now(),
  lastLoginAt: at(),
  disabledAt: at(),
});

export const adminSessions = pgTable(
  "admin_sessions",
  {
    /** SHA-256 of the cookie token; the token itself is never stored. */
    id: text().primaryKey(),
    userId: integer()
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    /** "password" = password checked, waiting for the 2FA code; "full" = signed in. */
    stage: text().$type<"password" | "full">().notNull(),
    expiresAt: at().notNull(),
    createdAt: now(),
    lastSeenAt: now(),
    ip: text(),
    userAgent: text(),
  },
  (t) => [index().on(t.userId)],
);

export const adminInvites = pgTable("admin_invites", {
  id: text().primaryKey(),
  email: text().notNull(),
  name: text().notNull(),
  role: text().$type<Role>().notNull(),
  invitedBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  expiresAt: at().notNull(),
  usedAt: at(),
  createdAt: now(),
});

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: serial().primaryKey(),
    email: text().notNull(),
    ip: text(),
    ok: boolean().notNull(),
    createdAt: now(),
  },
  (t) => [index().on(t.email, t.createdAt), index().on(t.ip, t.createdAt)],
);

/** Requests per address to the public forms and checkout, counted in fixed windows (src/lib/rate-limit.ts). */
export const rateLimits = pgTable("rate_limits", {
  key: text().primaryKey(),
  windowStart: now(),
  hits: integer().notNull().default(1),
});

export const auditLog = pgTable(
  "audit_log",
  {
    id: serial().primaryKey(),
    actorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    action: text().notNull(),
    targetType: text(),
    targetId: text(),
    details: jsonb().$type<Record<string, unknown>>(),
    createdAt: now(),
  },
  (t) => [index().on(t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial().primaryKey(),
    userId: integer()
      .notNull()
      .references(() => adminUsers.id, { onDelete: "cascade" }),
    type: text().notNull(),
    title: text().notNull(),
    body: text(),
    link: text(),
    readAt: at(),
    createdAt: now(),
  },
  (t) => [index().on(t.userId, t.readAt)],
);

/** Store settings, homepage content and other single values, as JSON by key. */
export const settings = pgTable("settings", {
  key: text().primaryKey(),
  value: jsonb().notNull(),
  updatedAt: now(),
  updatedBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
});

/** Stripe events already handled, so a resent event isn't processed twice. */
export const webhookEvents = pgTable("webhook_events", {
  id: text().primaryKey(),
  type: text().notNull(),
  livemode: boolean().notNull(),
  receivedAt: now(),
  processedAt: at(),
  error: text(),
});

/* ───────────── Catalog ───────────── */

/** `slot` marks one of the five standard photos (see src/lib/photo-slots.ts). */
export type Photo = { url: string; alt?: L; slot?: string };
export type Rights = { source: "own" | "commissioned" | "licensed" | "customer" | "unknown"; note?: string };
export type ArtJson = { pattern: string; colors: [string, string, string]; shape?: string; finish?: string };

export const products = pgTable("products", {
  id: serial().primaryKey(),
  slug: text().notNull().unique(),
  name: text().notNull(),
  kind: text().$type<"watch" | "strap" | "storage">().notNull(),
  theme: text(),
  tag: text().$type<"unique" | "limited">(),
  badges: jsonb().$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  forHer: boolean().notNull().default(false),
  priceCents: integer().notNull(),
  compareAtCents: integer(),
  /** Null = made to order, no limit. */
  stock: integer(),
  edition: integer(),
  editionsSold: integer().notNull().default(0),
  tagline: jsonb().$type<L>().notNull(),
  description: jsonb().$type<L>().notNull(),
  photos: jsonb().$type<Photo[]>().notNull().default(sql`'[]'::jsonb`),
  art: jsonb().$type<ArtJson>().notNull(),
  baseModel: text(),
  taxCode: text(),
  personalised: boolean().notNull().default(false),
  rights: jsonb().$type<Rights>(),
  status: text().$type<"draft" | "published" | "archived">().notNull().default("published"),
  sort: integer().notNull().default(0),
  /** Shown in the home page carousel; position first (lower first), then most recently picked. */
  homeCarousel: boolean().notNull().default(false),
  homeCarouselPos: integer(),
  homeCarouselAt: timestamp({ withTimezone: true }),
  createdAt: now(),
  updatedAt: now(),
});

export type CollectionRule =
  | { type: "kind" | "not-kind" | "theme" | "tag"; value: string }
  | { type: "for-her" | "sale" }
  | { type: "manual"; slugs: string[] };

export const collections = pgTable("collections", {
  id: serial().primaryKey(),
  slug: text().notNull().unique(),
  title: jsonb().$type<L>().notNull(),
  description: jsonb().$type<L>().notNull(),
  rule: jsonb().$type<CollectionRule>().notNull(),
  art: jsonb().$type<ArtJson>().notNull(),
  banner: text(),
  sort: integer().notNull().default(0),
  hidden: boolean().notNull().default(false),
  updatedAt: now(),
});

/** Every change to stock, with its reason. */
export const stockMovements = pgTable(
  "stock_movements",
  {
    id: serial().primaryKey(),
    productSlug: text().notNull(),
    delta: integer().notNull(),
    reason: text().$type<"sale" | "return" | "manual" | "damaged" | "cancel" | "restock">().notNull(),
    orderId: integer(),
    actorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    note: text(),
    createdAt: now(),
  },
  (t) => [index().on(t.productSlug, t.createdAt)],
);

/** Pieces held for a shopper while their checkout is open. */
export const stockReservations = pgTable(
  "stock_reservations",
  {
    id: serial().primaryKey(),
    cartToken: text().notNull(),
    checkoutSessionId: text(),
    productSlug: text().notNull(),
    quantity: integer().notNull(),
    status: text().$type<"held" | "converted" | "released">().notNull().default("held"),
    expiresAt: at().notNull(),
    createdAt: now(),
  },
  (t) => [index().on(t.productSlug, t.status), index().on(t.cartToken), index().on(t.checkoutSessionId)],
);

/** Checkout sessions started on the site: for abandoned checkouts and conversion. */
export const checkoutSessions = pgTable(
  "checkout_sessions",
  {
    id: text().primaryKey(),
    cartToken: text(),
    status: text().$type<"open" | "complete" | "expired">().notNull().default("open"),
    locale: text(),
    items: jsonb().$type<{ slug: string; qty: number }[]>().notNull(),
    totalCents: integer().notNull(),
    email: text(),
    createdAt: now(),
    closedAt: at(),
  },
  (t) => [index().on(t.createdAt)],
);

export const materials = pgTable("materials", {
  id: serial().primaryKey(),
  name: text().notNull(),
  unit: text().notNull().default("ud."),
  stock: integer().notNull().default(0),
  lowThreshold: integer().notNull().default(3),
  createdAt: now(),
});

export const productMaterials = pgTable(
  "product_materials",
  {
    productSlug: text().notNull(),
    materialId: integer()
      .notNull()
      .references(() => materials.id, { onDelete: "cascade" }),
    quantity: integer().notNull().default(1),
  },
  (t) => [primaryKey({ columns: [t.productSlug, t.materialId] })],
);

/* ───────────── Orders ───────────── */

export type OrderStatus =
  | "awaiting_payment"
  | "paid"
  | "in_production"
  | "ready"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded"
  | "payment_failed";

export type Address = {
  name?: string | null;
  line1?: string | null;
  line2?: string | null;
  postal_code?: string | null;
  city?: string | null;
  state?: string | null;
  country?: string | null;
};

export const orders = pgTable(
  "orders",
  {
    id: serial().primaryKey(),
    kind: text().$type<"shop" | "commission">().notNull().default("shop"),
    commissionId: integer(),
    stripeSessionId: text().unique(),
    paymentIntentId: text(),
    livemode: boolean().notNull().default(false),
    status: text().$type<OrderStatus>().notNull(),
    productionStage: text(),
    assigneeId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    email: text(),
    name: text(),
    phone: text(),
    locale: text(),
    shippingAddress: jsonb().$type<Address>(),
    country: text(),
    /** Store currency (EUR). With Adaptive Pricing the customer may have paid in another. */
    currency: text().notNull().default("eur"),
    presentmentCurrency: text(),
    presentmentTotal: integer(),
    subtotal: integer().notNull().default(0),
    tax: integer().notNull().default(0),
    shippingAmount: integer().notNull().default(0),
    discount: integer().notNull().default(0),
    total: integer().notNull().default(0),
    refunded: integer().notNull().default(0),
    fee: integer(),
    promoCode: text(),
    giftNote: text(),
    paidAt: at(),
    dueAt: at(),
    shippedAt: at(),
    deliveredAt: at(),
    carrier: text(),
    trackingNumber: text(),
    finishedPhoto: text(),
    notes: text(),
    oversold: boolean().notNull().default(false),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index().on(t.status), index().on(t.createdAt), index().on(t.email)],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: serial().primaryKey(),
    orderId: integer()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productSlug: text(),
    name: text().notNull(),
    quantity: integer().notNull(),
    unitAmount: integer().notNull(),
    total: integer().notNull(),
    tax: integer().notNull().default(0),
    editionNumbers: jsonb().$type<number[]>(),
  },
  (t) => [index().on(t.orderId), index().on(t.productSlug)],
);

export const orderEvents = pgTable(
  "order_events",
  {
    id: serial().primaryKey(),
    orderId: integer()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    type: text().notNull(),
    message: text().notNull(),
    actorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    data: jsonb().$type<Record<string, unknown>>(),
    createdAt: now(),
  },
  (t) => [index().on(t.orderId)],
);

export const returns = pgTable(
  "returns",
  {
    id: serial().primaryKey(),
    orderId: integer()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text().$type<"requested" | "approved" | "received" | "refunded" | "rejected">().notNull().default("requested"),
    items: jsonb().$type<{ orderItemId: number; quantity: number }[]>().notNull(),
    reason: text(),
    note: text(),
    refundAmount: integer(),
    stripeRefundId: text(),
    restocked: boolean().notNull().default(false),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index().on(t.orderId)],
);

/* ───────────── Bespoke commissions ───────────── */

export type CommissionStatus =
  | "new"
  | "quoted"
  | "deposit_paid"
  | "sketch_sent"
  | "sketch_approved"
  | "balance_paid"
  | "shipped"
  | "declined";

export type Quote = {
  priceCents: number;
  depositPercent: number;
  buildDays: number;
  notes?: string;
  sentAt: string;
};

export const commissions = pgTable(
  "commissions",
  {
    id: serial().primaryKey(),
    /** SHA-256 of the private link token the customer uses, for lookups. */
    tokenHash: text().notNull().unique(),
    /** The same token encrypted with ADMIN_SECRET, so emails can repeat the link. */
    tokenEnc: text(),
    status: text().$type<CommissionStatus>().notNull().default("new"),
    name: text().notNull(),
    email: text().notNull(),
    phone: text(),
    locale: text().notNull().default("es"),
    baseModel: text(),
    brief: text().notNull(),
    referenceImages: jsonb().$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    rights: text().$type<"own_idea" | "existing_character" | "unknown">().notNull().default("unknown"),
    quote: jsonb().$type<Quote>(),
    depositCents: integer(),
    depositPaidAt: at(),
    balancePaidAt: at(),
    orderId: integer(),
    notes: text(),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index().on(t.status)],
);

export const commissionSketches = pgTable("commission_sketches", {
  id: serial().primaryKey(),
  commissionId: integer()
    .notNull()
    .references(() => commissions.id, { onDelete: "cascade" }),
  url: text().notNull(),
  note: text(),
  status: text().$type<"sent" | "approved" | "changes">().notNull().default("sent"),
  feedback: text(),
  createdAt: now(),
  decidedAt: at(),
});

export const commissionMessages = pgTable("commission_messages", {
  id: serial().primaryKey(),
  commissionId: integer()
    .notNull()
    .references(() => commissions.id, { onDelete: "cascade" }),
  from: text().$type<"shop" | "customer">().notNull(),
  authorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  body: text().notNull(),
  createdAt: now(),
});

/* ───────────── Inbox and newsletter ───────────── */

export const messages = pgTable(
  "messages",
  {
    id: serial().primaryKey(),
    name: text().notNull(),
    email: text().notNull(),
    phone: text(),
    body: text().notNull(),
    locale: text(),
    status: text().$type<"new" | "answered" | "closed">().notNull().default("new"),
    spam: boolean().notNull().default(false),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index().on(t.status)],
);

export const messageReplies = pgTable("message_replies", {
  id: serial().primaryKey(),
  messageId: integer()
    .notNull()
    .references(() => messages.id, { onDelete: "cascade" }),
  authorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  body: text().notNull(),
  sent: boolean().notNull().default(false),
  createdAt: now(),
});

export const subscribers = pgTable("subscribers", {
  id: serial().primaryKey(),
  email: text().notNull().unique(),
  locale: text(),
  source: text(),
  consentAt: now(),
  unsubscribedAt: at(),
});

/* ───────────── Content ───────────── */

export const posts = pgTable("posts", {
  id: serial().primaryKey(),
  slug: text().notNull().unique(),
  title: jsonb().$type<L>().notNull(),
  excerpt: jsonb().$type<L>().notNull(),
  category: jsonb().$type<L>().notNull(),
  body: jsonb().$type<L>().notNull(),
  author: text().notNull(),
  tags: jsonb().$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  minutes: integer().notNull().default(3),
  cover: text(),
  art: jsonb().$type<ArtJson>().notNull(),
  status: text().$type<"draft" | "published">().notNull().default("published"),
  publishedAt: date().notNull(),
  updatedAt: now(),
});

export type PageSection = { h: L; body: L; table?: { head: L[]; rows: L[][] } };

export const pages = pgTable("pages", {
  slug: text().primaryKey(),
  title: jsonb().$type<L>().notNull(),
  sub: jsonb().$type<L>().notNull(),
  sections: jsonb().$type<PageSection[]>().notNull(),
  updatedAt: now(),
  updatedBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
});

export const pageVersions = pgTable(
  "page_versions",
  {
    id: serial().primaryKey(),
    pageSlug: text().notNull(),
    title: jsonb().$type<L>().notNull(),
    sub: jsonb().$type<L>().notNull(),
    sections: jsonb().$type<PageSection[]>().notNull(),
    authorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: now(),
  },
  (t) => [index().on(t.pageSlug, t.createdAt)],
);

/** Overrides for the site's interface text, by dotted key ("ui.cart.title"). */
export const translations = pgTable(
  "translations",
  {
    key: text().notNull(),
    locale: text().notNull(),
    value: text().notNull(),
    updatedAt: now(),
  },
  (t) => [primaryKey({ columns: [t.key, t.locale] })],
);

/* ───────────── Analytics ───────────── */

/** Anonymous daily counters: no cookies, no personal data. */
export const analyticsDaily = pgTable(
  "analytics_daily",
  {
    day: date().notNull(),
    metric: text().$type<"visit" | "view" | "add_to_cart" | "checkout_start">().notNull(),
    key: text().notNull().default(""),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.metric, t.key] })],
);

/** Uploaded files (photos, sketches, banners). */
export const files = pgTable(
  "files",
  {
    id: serial().primaryKey(),
    url: text().notNull(),
    pathname: text().notNull(),
    contentType: text().notNull(),
    size: integer().notNull(),
    width: integer(),
    height: integer(),
    purpose: text().notNull(),
    createdBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: now(),
  },
  (t) => [uniqueIndex().on(t.pathname)],
);
