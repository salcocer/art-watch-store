import "server-only";

// «Redes» publishing on the connected accounts by itself (networks.ts). A job runs
// every 5 minutes: it hands each publication's files over shortly before its time,
// and makes it public when the time comes and the network has them ready.

import { and, asc, eq, gt, isNotNull, lte } from "drizzle-orm";
import type { DB } from "@/db";
import { settings, socialAccounts, socialContent, socialPosts, type SocialNetwork } from "@/db/schema";
import { decrypt, encrypt } from "./crypto";
import { NetworkError, networks, type AppKeys, type Connected, type Connector, type Network, type Piece, type Target, type Tokens } from "./networks";

const MINUTE = 60_000;
/** Later than this, it's better to ask than to publish out of the blue. */
const TOO_LATE_MS = 2 * 60 * MINUTE;
/** A step without news for this long was cut off. */
const CUT_OFF_MS = 10 * MINUTE;
const GIVE_UP_MS = 60 * MINUTE;

export type Account = typeof socialAccounts.$inferSelect;
export type Networks = Record<SocialNetwork, Network>;

const APPS_SETTING = "social_apps";
type StoredApps = Partial<Record<Connector, { id: string; secretEnc: string; configId?: string }>>;

async function storedApps(db: DB) {
  const [row] = await db.select().from(settings).where(eq(settings.key, APPS_SETTING));
  return (row?.value as StoredApps | undefined) ?? {};
}

/** Meta's ids are numbers, and Instagram through Facebook also needs its configuration's: anything else was never a working key. */
export const validKeys = (connector: Connector, keys: { id: string; configId?: string }) =>
  connector === "tiktok" || (/^\d+$/.test(keys.id) && (keys.configId ? /^\d+$/.test(keys.configId) : connector !== "instagram"));

/** The connectors whose keys are saved, with what isn't secret about them. */
export async function appsInfo(db: DB) {
  const apps = await storedApps(db);
  return Object.fromEntries(Object.entries(apps).filter(([k, v]) => validKeys(k as Connector, v)).map(([k, v]) => [k, { id: v.id, configId: v.configId }])) as Partial<Record<Connector, { id: string; configId?: string }>>;
}

export async function appKeys(db: DB, connector: Connector): Promise<AppKeys | null> {
  const app = (await storedApps(db))[connector];
  return app && validKeys(connector, app) ? { id: app.id, secret: decrypt(app.secretEnc), configId: app.configId } : null;
}

/** An empty secret keeps the one already saved. False if there's none. */
export async function saveAppKeys(db: DB, connector: Connector, keys: AppKeys, adminId: number) {
  const apps = await storedApps(db);
  const secretEnc = keys.secret ? encrypt(keys.secret) : apps[connector]?.id === keys.id ? apps[connector].secretEnc : null;
  if (!secretEnc) return false;
  const value: StoredApps = { ...apps, [connector]: { id: keys.id, secretEnc, ...(keys.configId ? { configId: keys.configId } : {}) } };
  await db.insert(settings).values({ key: APPS_SETTING, value, updatedBy: adminId }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date(), updatedBy: adminId } });
  return true;
}

export const connectedAccounts = (db: DB) =>
  db.select().from(socialAccounts).where(isNotNull(socialAccounts.tokensEnc)).orderBy(asc(socialAccounts.network), asc(socialAccounts.name));

export async function saveAccounts(db: DB, network: SocialNetwork, found: Connected[], adminId: number) {
  for (const a of found) {
    const set = { name: a.name, tokensEnc: encrypt(JSON.stringify(a.tokens)), expiresAt: a.expiresAt, error: null, connectedBy: adminId, updatedAt: new Date() };
    await db
      .insert(socialAccounts)
      .values({ network, externalId: a.externalId, ...set })
      .onConflictDoUpdate({ target: [socialAccounts.network, socialAccounts.externalId], set });
  }
}

// When a login gives several accounts, they wait here for the person to pick.
const pendingKey = (adminId: number) => `social_pending_${adminId}`;
const PENDING_MS = 15 * MINUTE;
type Pending = { network: SocialNetwork; until: number; found: (Omit<Connected, "expiresAt"> & { expiresAt: string | null })[] };

export async function savePending(db: DB, network: SocialNetwork, found: Connected[], adminId: number, now = new Date()) {
  const value = encrypt(JSON.stringify({ network, until: now.getTime() + PENDING_MS, found }));
  const key = pendingKey(adminId);
  await db.insert(settings).values({ key, value, updatedBy: adminId }).onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: now, updatedBy: adminId } });
}

export async function pendingAccounts(db: DB, adminId: number, now = new Date()): Promise<{ network: SocialNetwork; found: Connected[] } | null> {
  const [row] = await db.select().from(settings).where(eq(settings.key, pendingKey(adminId)));
  if (!row) return null;
  const { network, until, found } = JSON.parse(decrypt(row.value as string)) as Pending;
  if (until < now.getTime()) return null;
  return { network, found: found.map((a) => ({ ...a, expiresAt: a.expiresAt ? new Date(a.expiresAt) : null })) };
}

export const clearPending = (db: DB, adminId: number) => db.delete(settings).where(eq(settings.key, pendingKey(adminId)));

/** Forgets its tokens. What it published stays in the calendar. */
export async function disconnectAccount(db: DB, id: number) {
  await db.update(socialAccounts).set({ tokensEnc: null, expiresAt: null, error: null, updatedAt: new Date() }).where(eq(socialAccounts.id, id));
}

/** The account as the network is asked for it, with a working token, renewed when it's about to expire. */
async function accessToken(db: DB, account: Account, net: Network, now: Date): Promise<Target> {
  if (!account.tokensEnc) throw new NetworkError("La cuenta ya no está conectada: vuelve a conectarla en Cuentas.", "auth");
  const tokens = JSON.parse(decrypt(account.tokensEnc)) as Tokens;
  const target = (t: Tokens): Target => ({ externalId: account.externalId, token: t.access, ...(t.via ? { via: t.via } : {}) });
  if (!net.refresh || !account.expiresAt || account.expiresAt.getTime() - now.getTime() > (net.refreshBeforeMs ?? 0)) return target(tokens);
  const app = await appKeys(db, tokens.via === "instagram" ? "instagram-login" : account.network);
  if (!app) throw new NetworkError("Faltan las claves de esa red en Cuentas.", "refused");
  try {
    const fresh = await net.refresh(app, tokens);
    await db
      .update(socialAccounts)
      .set({ tokensEnc: encrypt(JSON.stringify(fresh.tokens)), expiresAt: fresh.expiresAt, updatedAt: new Date() })
      .where(eq(socialAccounts.id, account.id));
    return target(fresh.tokens);
  } catch (e) {
    // Renewing early leaves time: today's token still works.
    if (account.expiresAt > now) return target(tokens);
    throw e;
  }
}

/** Run once a day, so an account that publishes little doesn't lapse. */
export async function renewAccounts(db: DB, nets: Networks = networks, now = new Date()) {
  for (const account of await connectedAccounts(db)) {
    try {
      await accessToken(db, account, nets[account.network], now);
    } catch (e) {
      await noteAccount(db, account, e);
    }
  }
}

async function noteAccount(db: DB, account: Account, e: unknown) {
  if (e instanceof NetworkError && e.kind === "auth") await db.update(socialAccounts).set({ error: e.message, updatedAt: new Date() }).where(eq(socialAccounts.id, account.id));
}

type Post = typeof socialPosts.$inferSelect;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** One round: hands over what's due soon and publishes what's ready. */
export async function publishDirect(db: DB, site: string, nets: Networks = networks, now = new Date()) {
  const result = { sent: 0, failed: 0 };
  const longest = Math.max(...Object.values(nets).map((n) => n.leadMs));
  const base = () =>
    db
      .select({ post: socialPosts, content: socialContent, account: socialAccounts })
      .from(socialPosts)
      .innerJoin(socialContent, eq(socialContent.id, socialPosts.contentId))
      .innerJoin(socialAccounts, eq(socialAccounts.id, socialPosts.accountId));

  const update = (post: Post, set: Partial<Post>) => db.update(socialPosts).set({ ...set, updatedAt: now }).where(eq(socialPosts.id, post.id));
  const fail = async (post: Post, error: string) => {
    await update(post, { status: "failed", error });
    result.failed++;
  };
  const done = async (post: Post) => {
    await update(post, { status: "published", remoteStep: null, error: null });
    result.sent++;
  };
  const piece = (post: Post, c: typeof socialContent.$inferSelect): Piece => {
    const full = (url: string) => new URL(url, site).toString();
    return { kind: c.kind, text: post.text, media: c.media.map(full), cover: c.cover ? full(c.cover) : null, coverMs: c.coverMs };
  };
  const target = async (account: Account, net: Network) => {
    // Read again: an earlier publication of this round may have renewed the token.
    const [fresh] = await db.select().from(socialAccounts).where(eq(socialAccounts.id, account.id));
    return accessToken(db, fresh ?? account, net, now);
  };

  // 1. What was already handed over.
  const underway = await base()
    .where(eq(socialPosts.status, "sending"))
    .orderBy(asc(socialPosts.scheduledAt))
    .limit(40);
  for (const { post, content, account } of underway) {
    const net = nets[account.network];
    const quiet = now.getTime() - post.updatedAt.getTime();
    if (!post.remoteId) {
      if (quiet > CUT_OFF_MS) await fail(post, "El envío se cortó antes de publicarse. Vuelve a intentarlo.");
      continue;
    }
    try {
      const to = await target(account, net);
      const found = await net.check(to, post.remoteId);
      if (found.state === "error") await fail(post, found.message);
      else if (found.state === "published") await done(post);
      else if (found.state === "inbox") {
        await update(post, { status: "inbox", remoteStep: null });
        result.sent++;
      } else if (post.remoteStep === "publishing") {
        // It was asked to publish and hasn't confirmed: never ask twice.
        if (quiet > GIVE_UP_MS || (found.state === "ready" && account.network !== "facebook" && quiet > CUT_OFF_MS))
          await fail(post, "La red no ha confirmado que se publicara. Mira en la cuenta si salió antes de reintentar.");
      } else if (found.state === "processing") {
        if (quiet > GIVE_UP_MS) await fail(post, "La red no ha terminado de procesar el archivo. Vuelve a intentarlo.");
      } else if (post.scheduledAt <= now) {
        // Claimed first, so two rounds at once can't both publish it.
        const [claimed] = await db
          .update(socialPosts)
          .set({ remoteStep: "publishing", updatedAt: now })
          .where(and(eq(socialPosts.id, post.id), eq(socialPosts.status, "sending"), eq(socialPosts.remoteStep, "preparing")))
          .returning({ id: socialPosts.id });
        if (claimed && (await net.publish(to, post.remoteId, piece(post, content)))) await done(post);
      }
    } catch (e) {
      // Without a clear answer, the next round asks again.
      if (e instanceof NetworkError && e.kind !== "unsure") {
        await noteAccount(db, account, e);
        await fail(post, e.message);
      } else {
        console.error("social publish", post.id, message(e));
        if (quiet > GIVE_UP_MS) await fail(post, `${message(e)} Mira en la cuenta si salió antes de reintentar.`);
      }
    }
  }

  // 2. What's due soon.
  const due = await base()
    .where(and(eq(socialPosts.status, "planned"), lte(socialPosts.scheduledAt, new Date(now.getTime() + longest))))
    .orderBy(asc(socialPosts.scheduledAt))
    .limit(20);
  for (const { post, content, account } of due) {
    const net = nets[account.network];
    if (post.scheduledAt.getTime() - now.getTime() > net.leadMs) continue;
    if (now.getTime() - post.scheduledAt.getTime() > TOO_LATE_MS) {
      await fail(post, "Se pasó la hora sin poder publicarse. Elige otra.");
      continue;
    }
    const [claimed] = await db
      .update(socialPosts)
      .set({ status: "sending", remoteId: null, remoteStep: "preparing", error: null, updatedAt: now })
      .where(and(eq(socialPosts.id, post.id), eq(socialPosts.status, "planned")))
      .returning({ id: socialPosts.id });
    if (!claimed) continue;
    try {
      const remoteId = await net.prepare(await target(account, net), piece(post, content));
      await update(post, { remoteId });
    } catch (e) {
      await noteAccount(db, account, e);
      await fail(post, message(e));
    }
  }

  // 3. Drafts waiting in someone's TikTok: were they published?
  const drafts = await base()
    .where(and(eq(socialPosts.status, "inbox"), isNotNull(socialPosts.remoteId), gt(socialPosts.scheduledAt, new Date(now.getTime() - 2 * 86400_000))))
    .limit(20);
  for (const { post, account } of drafts) {
    try {
      const net = nets[account.network];
      const found = await net.check(await target(account, net), post.remoteId!);
      if (found.state === "published") await update(post, { status: "published" });
    } catch (e) {
      console.error("social draft", post.id, message(e));
    }
  }
  return result;
}
