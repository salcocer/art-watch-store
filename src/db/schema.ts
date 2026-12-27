// The store's database (Cloudflare D1, which is SQLite): admin accounts, the
// catalog, orders, stock, commissions, messages and content. Money is stored in
// cents of the store currency (EUR); times as milliseconds (Date in the code);
// JSON as text. After changing this file, run `npm run db:generate` to write a migration.

import { index, integer, primaryKey, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

type L = { es: string; en: string };
const now = () =>
  integer({ mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date());
const at = () => integer({ mode: "timestamp_ms" });
const bool = () => integer({ mode: "boolean" });
const json = () => text({ mode: "json" });

/* ───────────── Admin accounts ───────────── */

export type Role = "owner" | "workshop" | "support";

export const adminUsers = sqliteTable("admin_users", {
  id: integer().primaryKey({ autoIncrement: true }),
  email: text().notNull().unique(),
  name: text().notNull(),
  role: text().$type<Role>().notNull(),
  passwordHash: text().notNull(),
  totpSecret: text(),
  totpEnabled: bool().notNull().default(false),
  /** The Google account this person signs in with: Google's permanent id for it, and its email to show. */
  googleSub: text().unique(),
  googleEmail: text(),
  /** Notification types this person gets by email. */
  notify: json()
    .$type<string[]>()
    .notNull()
    .$defaultFn(() => ["order", "commission", "message", "alert"]),
  createdAt: now(),
  lastLoginAt: at(),
  disabledAt: at(),
});

export const adminSessions = sqliteTable(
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
  (t) => [index("admin_sessions_user_id_idx").on(t.userId)],
);

export const adminInvites = sqliteTable("admin_invites", {
  id: text().primaryKey(),
  email: text().notNull(),
  name: text().notNull(),
  role: text().$type<Role>().notNull(),
  invitedBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  expiresAt: at().notNull(),
  usedAt: at(),
  createdAt: now(),
});

export const loginAttempts = sqliteTable(
  "login_attempts",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    email: text().notNull(),
    ip: text(),
    ok: bool().notNull(),
    createdAt: now(),
  },
  (t) => [index("login_attempts_email_created_at_idx").on(t.email, t.createdAt), index("login_attempts_ip_created_at_idx").on(t.ip, t.createdAt)],
);

/** Requests per address to the public forms and checkout, counted in fixed windows (src/lib/rate-limit.ts). */
export const rateLimits = sqliteTable("rate_limits", {
  key: text().primaryKey(),
  windowStart: now(),
  hits: integer().notNull().default(1),
});

export const auditLog = sqliteTable(
  "audit_log",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    actorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    action: text().notNull(),
    targetType: text(),
    targetId: text(),
    details: json().$type<Record<string, unknown>>(),
    createdAt: now(),
  },
  (t) => [index("audit_log_created_at_idx").on(t.createdAt)],
);

export const notifications = sqliteTable(
  "notifications",
  {
    id: integer().primaryKey({ autoIncrement: true }),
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
  (t) => [index("notifications_user_id_read_at_idx").on(t.userId, t.readAt)],
);

/** Store settings, homepage content and other single values, as JSON by key. */
export const settings = sqliteTable("settings", {
  key: text().primaryKey(),
  value: json().notNull(),
  updatedAt: now(),
  updatedBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
});

/** Stripe events already handled, so a resent event isn't processed twice. */
export const webhookEvents = sqliteTable("webhook_events", {
  id: text().primaryKey(),
  type: text().notNull(),
  livemode: bool().notNull(),
  receivedAt: now(),
  processedAt: at(),
  error: text(),
});

/* ───────────── Catalog ───────────── */

/** `slot` marks one of the five standard photos (see src/lib/photo-slots.ts). */
export type Photo = { url: string; alt?: L; slot?: string };
export type Rights = { source: "own" | "commissioned" | "licensed" | "customer" | "unknown"; note?: string };
export type ArtJson = { pattern: string; colors: [string, string, string]; shape?: string; finish?: string };

export const products = sqliteTable("products", {
  id: integer().primaryKey({ autoIncrement: true }),
  slug: text().notNull().unique(),
  name: text().notNull(),
  kind: text().$type<"watch" | "strap" | "storage">().notNull(),
  theme: text(),
  tag: text().$type<"unique" | "limited">(),
  badges: json().$type<string[]>().notNull().$defaultFn(() => []),
  forHer: bool().notNull().default(false),
  priceCents: integer().notNull(),
  compareAtCents: integer(),
  /** Null = made to order, no limit. */
  stock: integer(),
  edition: integer(),
  editionsSold: integer().notNull().default(0),
  tagline: json().$type<L>().notNull(),
  description: json().$type<L>().notNull(),
  photos: json().$type<Photo[]>().notNull().$defaultFn(() => []),
  art: json().$type<ArtJson>().notNull(),
  baseModel: text(),
  taxCode: text(),
  personalised: bool().notNull().default(false),
  rights: json().$type<Rights>(),
  status: text().$type<"draft" | "published" | "archived">().notNull().default("published"),
  sort: integer().notNull().default(0),
  /** Shown in the home page carousel; position first (lower first), then most recently picked. */
  homeCarousel: bool().notNull().default(false),
  homeCarouselPos: integer(),
  homeCarouselAt: at(),
  createdAt: now(),
  updatedAt: now(),
});

export type CollectionRule =
  | { type: "kind" | "not-kind" | "theme" | "tag"; value: string }
  | { type: "for-her" | "sale" }
  | { type: "manual"; slugs: string[] };

export const collections = sqliteTable("collections", {
  id: integer().primaryKey({ autoIncrement: true }),
  slug: text().notNull().unique(),
  title: json().$type<L>().notNull(),
  description: json().$type<L>().notNull(),
  rule: json().$type<CollectionRule>().notNull(),
  art: json().$type<ArtJson>().notNull(),
  banner: text(),
  sort: integer().notNull().default(0),
  hidden: bool().notNull().default(false),
  updatedAt: now(),
});

/** Every change to stock, with its reason. */
export const stockMovements = sqliteTable(
  "stock_movements",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    productSlug: text().notNull(),
    delta: integer().notNull(),
    reason: text().$type<"sale" | "return" | "manual" | "damaged" | "cancel" | "restock">().notNull(),
    orderId: integer(),
    actorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    note: text(),
    createdAt: now(),
  },
  (t) => [index("stock_movements_product_slug_created_at_idx").on(t.productSlug, t.createdAt)],
);

/** Pieces held for a shopper while their checkout is open. */
export const stockReservations = sqliteTable(
  "stock_reservations",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    cartToken: text().notNull(),
    checkoutSessionId: text(),
    productSlug: text().notNull(),
    quantity: integer().notNull(),
    status: text().$type<"held" | "converted" | "released">().notNull().default("held"),
    expiresAt: at().notNull(),
    createdAt: now(),
  },
  (t) => [index("stock_reservations_product_slug_status_idx").on(t.productSlug, t.status), index("stock_reservations_cart_token_idx").on(t.cartToken), index("stock_reservations_checkout_session_id_idx").on(t.checkoutSessionId)],
);

/** Checkout sessions started on the site: for abandoned checkouts and conversion. */
export const checkoutSessions = sqliteTable(
  "checkout_sessions",
  {
    id: text().primaryKey(),
    cartToken: text(),
    status: text().$type<"open" | "complete" | "expired">().notNull().default("open"),
    locale: text(),
    items: json().$type<{ slug: string; qty: number }[]>().notNull(),
    totalCents: integer().notNull(),
    email: text(),
    createdAt: now(),
    closedAt: at(),
  },
  (t) => [index("checkout_sessions_created_at_idx").on(t.createdAt)],
);

export const materials = sqliteTable("materials", {
  id: integer().primaryKey({ autoIncrement: true }),
  name: text().notNull(),
  unit: text().notNull().default("ud."),
  stock: integer().notNull().default(0),
  lowThreshold: integer().notNull().default(3),
  createdAt: now(),
});

export const productMaterials = sqliteTable(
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

/* ───────────── Social media ───────────── */

export type SocialNetwork = "instagram" | "tiktok" | "facebook";

/** A reel or a carousel made for a watch («Crear contenido para redes»), kept with its product. */
export const socialContent = sqliteTable(
  "social_content",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    /** The watch it's about; empty for a video of the whole shop. */
    productSlug: text().notNull(),
    /** Other watches that appear in it. */
    otherSlugs: json().$type<string[]>(),
    kind: text().$type<"reel" | "carousel">().notNull(),
    title: text().notNull(),
    /** Upload addresses: the video, or the carousel's images in order. */
    media: json().$type<string[]>().notNull(),
    cover: text(),
    /** Where the cover frame is in the video. */
    coverMs: integer(),
    captions: json().$type<Record<SocialNetwork, string>>().notNull(),
    createdAt: now(),
  },
  (t) => [index("social_content_product_slug_idx").on(t.productSlug)],
);

/** An account that authorised the shop to publish on it directly. */
export const socialAccounts = sqliteTable(
  "social_accounts",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    network: text().$type<SocialNetwork>().notNull(),
    /** Its id on the network: connecting it again updates this row. */
    externalId: text().notNull(),
    name: text().notNull(),
    /** Its tokens (JSON), encrypted with ADMIN_SECRET; null once disconnected. */
    tokensEnc: text(),
    /** When the access token stops working; null if it doesn't. */
    expiresAt: at(),
    /** Why it needs to be connected again. */
    error: text(),
    connectedBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [uniqueIndex("social_accounts_network_external_id_idx").on(t.network, t.externalId)],
);

/**
 * One publication on one account. "planned" lives only here; "sending" while it's
 * being handed over; "inbox" is a draft in the person's TikTok app, for them to
 * publish.
 */
export const socialPosts = sqliteTable(
  "social_posts",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    contentId: integer()
      .notNull()
      .references(() => socialContent.id, { onDelete: "cascade" }),
    network: text().$type<SocialNetwork>().notNull(),
    text: text().notNull(),
    scheduledAt: at().notNull(),
    status: text().$type<"planned" | "sending" | "inbox" | "published" | "failed">().notNull().default("planned"),
    /** The account it goes to directly (never deleted, only disconnected); null when it's published by hand. */
    accountId: integer().references(() => socialAccounts.id),
    /** Unused since the shop left Buffer. */
    bufferPostId: text(),
    /** Published directly: what the network calls it, and how far it got. */
    remoteId: text(),
    remoteStep: text().$type<"preparing" | "publishing">(),
    error: text(),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index("social_posts_scheduled_at_idx").on(t.scheduledAt), index("social_posts_content_id_idx").on(t.contentId), index("social_posts_status_idx").on(t.status)],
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

export const orders = sqliteTable(
  "orders",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    kind: text().$type<"shop" | "commission">().notNull().default("shop"),
    commissionId: integer(),
    stripeSessionId: text().unique(),
    paymentIntentId: text(),
    livemode: bool().notNull().default(false),
    status: text().$type<OrderStatus>().notNull(),
    productionStage: text(),
    assigneeId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    email: text(),
    name: text(),
    phone: text(),
    locale: text(),
    shippingAddress: json().$type<Address>(),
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
    oversold: bool().notNull().default(false),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index("orders_status_idx").on(t.status), index("orders_created_at_idx").on(t.createdAt), index("orders_email_idx").on(t.email)],
);

export const orderItems = sqliteTable(
  "order_items",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    orderId: integer()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productSlug: text(),
    name: text().notNull(),
    quantity: integer().notNull(),
    unitAmount: integer().notNull(),
    total: integer().notNull(),
    tax: integer().notNull().default(0),
    editionNumbers: json().$type<number[]>(),
  },
  (t) => [index("order_items_order_id_idx").on(t.orderId), index("order_items_product_slug_idx").on(t.productSlug)],
);

export const orderEvents = sqliteTable(
  "order_events",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    orderId: integer()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    type: text().notNull(),
    message: text().notNull(),
    actorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    data: json().$type<Record<string, unknown>>(),
    createdAt: now(),
  },
  (t) => [index("order_events_order_id_idx").on(t.orderId)],
);

export const returns = sqliteTable(
  "returns",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    orderId: integer()
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    status: text().$type<"requested" | "approved" | "received" | "refunded" | "rejected">().notNull().default("requested"),
    items: json().$type<{ orderItemId: number; quantity: number }[]>().notNull(),
    reason: text(),
    note: text(),
    refundAmount: integer(),
    stripeRefundId: text(),
    restocked: bool().notNull().default(false),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index("returns_order_id_idx").on(t.orderId)],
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

export const commissions = sqliteTable(
  "commissions",
  {
    id: integer().primaryKey({ autoIncrement: true }),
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
    referenceImages: json().$type<string[]>().notNull().$defaultFn(() => []),
    rights: text().$type<"own_idea" | "existing_character" | "unknown">().notNull().default("unknown"),
    quote: json().$type<Quote>(),
    depositCents: integer(),
    depositPaidAt: at(),
    balancePaidAt: at(),
    orderId: integer(),
    notes: text(),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index("commissions_status_idx").on(t.status)],
);

export const commissionSketches = sqliteTable("commission_sketches", {
  id: integer().primaryKey({ autoIncrement: true }),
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

export const commissionMessages = sqliteTable("commission_messages", {
  id: integer().primaryKey({ autoIncrement: true }),
  commissionId: integer()
    .notNull()
    .references(() => commissions.id, { onDelete: "cascade" }),
  from: text().$type<"shop" | "customer">().notNull(),
  authorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  body: text().notNull(),
  createdAt: now(),
});

/* ───────────── Inbox and newsletter ───────────── */

export const messages = sqliteTable(
  "messages",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    name: text().notNull(),
    email: text().notNull(),
    phone: text(),
    body: text().notNull(),
    locale: text(),
    status: text().$type<"new" | "answered" | "closed">().notNull().default("new"),
    spam: bool().notNull().default(false),
    createdAt: now(),
    updatedAt: now(),
  },
  (t) => [index("messages_status_idx").on(t.status)],
);

export const messageReplies = sqliteTable("message_replies", {
  id: integer().primaryKey({ autoIncrement: true }),
  messageId: integer()
    .notNull()
    .references(() => messages.id, { onDelete: "cascade" }),
  authorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
  body: text().notNull(),
  sent: bool().notNull().default(false),
  createdAt: now(),
});

export const subscribers = sqliteTable("subscribers", {
  id: integer().primaryKey({ autoIncrement: true }),
  email: text().notNull().unique(),
  locale: text(),
  source: text(),
  consentAt: now(),
  unsubscribedAt: at(),
});

/* ───────────── Content ───────────── */

export const posts = sqliteTable("posts", {
  id: integer().primaryKey({ autoIncrement: true }),
  slug: text().notNull().unique(),
  title: json().$type<L>().notNull(),
  excerpt: json().$type<L>().notNull(),
  category: json().$type<L>().notNull(),
  body: json().$type<L>().notNull(),
  author: text().notNull(),
  tags: json().$type<string[]>().notNull().$defaultFn(() => []),
  minutes: integer().notNull().default(3),
  cover: text(),
  art: json().$type<ArtJson>().notNull(),
  status: text().$type<"draft" | "published">().notNull().default("published"),
  /** YYYY-MM-DD */
  publishedAt: text().notNull(),
  updatedAt: now(),
});

export type PageSection = { h: L; body: L; table?: { head: L[]; rows: L[][] } };

export const pages = sqliteTable("pages", {
  slug: text().primaryKey(),
  title: json().$type<L>().notNull(),
  sub: json().$type<L>().notNull(),
  sections: json().$type<PageSection[]>().notNull(),
  updatedAt: now(),
  updatedBy: integer().references(() => adminUsers.id, { onDelete: "set null" }),
});

export const pageVersions = sqliteTable(
  "page_versions",
  {
    id: integer().primaryKey({ autoIncrement: true }),
    pageSlug: text().notNull(),
    title: json().$type<L>().notNull(),
    sub: json().$type<L>().notNull(),
    sections: json().$type<PageSection[]>().notNull(),
    authorId: integer().references(() => adminUsers.id, { onDelete: "set null" }),
    createdAt: now(),
  },
  (t) => [index("page_versions_page_slug_created_at_idx").on(t.pageSlug, t.createdAt)],
);

/** Overrides for the site's interface text, by dotted key ("ui.cart.title"). */
export const translations = sqliteTable(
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
export const analyticsDaily = sqliteTable(
  "analytics_daily",
  {
    /** YYYY-MM-DD */
    day: text().notNull(),
    metric: text().$type<"visit" | "view" | "add_to_cart" | "checkout_start">().notNull(),
    key: text().notNull().default(""),
    count: integer().notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.day, t.metric, t.key] })],
);

/** Uploaded files (photos, sketches, banners). */
export const files = sqliteTable(
  "files",
  {
    id: integer().primaryKey({ autoIncrement: true }),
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
  (t) => [uniqueIndex("files_pathname_unique").on(t.pathname)],
);
