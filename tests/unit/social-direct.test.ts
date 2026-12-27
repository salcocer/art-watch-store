import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { adminUsers, settings, socialAccounts, socialContent, socialPosts } from "@/db/schema";
import { appKeys, appsInfo, clearPending, connectedAccounts, disconnectAccount, pendingAccounts, publishDirect, renewAccounts, saveAccounts, saveAppKeys, savePending, type Networks } from "@/lib/admin/direct";
import { bufferAccounts } from "@/lib/admin/buffer";
import { logins, NetworkError, networks, type Network } from "@/lib/admin/networks";
import { testDb } from "./helpers/db";

let db: DB;
let dispose: () => Promise<void>;
const SITE = "https://nanudi.es";
const NOW = new Date("2027-01-10T18:00:00Z");
const at = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

beforeEach(async () => {
  vi.stubEnv("ADMIN_SECRET", "test-admin-secret-0123456789abcdefghij");
  ({ db, dispose } = await testDb());
  await db.delete(socialPosts);
  await db.delete(socialContent);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  await dispose();
});

const fake = (over: Partial<Network> = {}): Network => ({
  authorizeUrl: () => "",
  connect: async () => [],
  leadMs: 10 * 60_000,
  prepare: vi.fn(async () => "remote"),
  check: vi.fn(async () => ({ state: "ready" as const })),
  publish: vi.fn(async () => true),
  ...over,
});
const all = (net: Network): Networks => ({ instagram: net, facebook: net, tiktok: net });

async function plan(scheduledAt: Date, network: "instagram" | "facebook" | "tiktok" = "instagram") {
  await saveAccounts(db, network, [{ externalId: "9", name: "@nanudi", tokens: { access: "tok" }, expiresAt: null }], null as never);
  const [account] = await db.select().from(socialAccounts);
  const [content] = await db
    .insert(socialContent)
    .values({ productSlug: "kumo", kind: "reel", title: "Reel", media: ["/redes/a.mp4"], cover: "/redes/a.jpg", captions: { instagram: "", tiktok: "", facebook: "" } })
    .returning();
  await db.insert(socialPosts).values({ contentId: content!.id, network, accountId: account!.id, text: "hola", scheduledAt });
  return account!;
}
const post = async () => (await db.select().from(socialPosts))[0]!;

describe("publishing directly", () => {
  it("prepares shortly before the time and publishes at it, once", async () => {
    await plan(at(10));
    const net = fake();
    await publishDirect(db, SITE, all(net), at(-5));
    expect(net.prepare).not.toHaveBeenCalled();
    await publishDirect(db, SITE, all(net), at(0));
    expect(net.prepare).toHaveBeenCalledWith({ externalId: "9", token: "tok" }, expect.objectContaining({ text: "hola", media: ["https://nanudi.es/redes/a.mp4"], cover: "https://nanudi.es/redes/a.jpg" }));
    await publishDirect(db, SITE, all(net), at(5));
    expect(net.publish).not.toHaveBeenCalled();
    expect(await publishDirect(db, SITE, all(net), at(10))).toEqual({ sent: 1, failed: 0 });
    await publishDirect(db, SITE, all(net), at(15));
    expect(net.prepare).toHaveBeenCalledTimes(1);
    expect(net.publish).toHaveBeenCalledTimes(1);
    expect((await post()).status).toBe("published");
  });

  it("never publishes twice when the answer is lost", async () => {
    await plan(at(0));
    const net = fake({
      publish: vi.fn(async () => {
        throw new NetworkError("sin respuesta", "unsure");
      }),
    });
    for (const m of [0, 5, 10, 15, 20]) await publishDirect(db, SITE, all(net), at(m));
    expect(net.publish).toHaveBeenCalledTimes(1);
    expect(await post()).toMatchObject({ status: "failed", error: expect.stringContaining("Mira en la cuenta") });
  });

  it("notes it as published if the lost answer was a yes", async () => {
    await plan(at(0));
    const states = ["ready", "published"] as const;
    let i = 0;
    const net = fake({
      check: async () => ({ state: states[i++]! }),
      publish: async () => {
        throw new NetworkError("sin respuesta", "unsure");
      },
    });
    for (const m of [0, 5, 10]) await publishDirect(db, SITE, all(net), at(m));
    expect((await post()).status).toBe("published");
  });

  it("publishes once when two rounds run at the same time", async () => {
    await plan(at(0));
    const net = fake();
    await Promise.all([publishDirect(db, SITE, all(net), at(0)), publishDirect(db, SITE, all(net), at(0))]);
    await Promise.all([publishDirect(db, SITE, all(net), at(5)), publishDirect(db, SITE, all(net), at(5))]);
    expect(net.prepare).toHaveBeenCalledTimes(1);
    expect(net.publish).toHaveBeenCalledTimes(1);
  });

  it("leaves TikTok's drafts to their owner and notices when they publish", async () => {
    await plan(at(0), "tiktok");
    let state: "inbox" | "published" = "inbox";
    const net = fake({ leadMs: 0, check: async () => ({ state }) });
    await publishDirect(db, SITE, all(net), at(0));
    await publishDirect(db, SITE, all(net), at(5));
    expect((await post()).status).toBe("inbox");
    state = "published";
    await publishDirect(db, SITE, all(net), at(10));
    expect((await post()).status).toBe("published");
    expect(net.publish).not.toHaveBeenCalled();
  });

  it("asks to connect the account again when the network rejects it", async () => {
    await plan(at(0));
    const net = fake({
      prepare: async () => {
        throw new NetworkError("vuelve a conectarla", "auth");
      },
    });
    expect(await publishDirect(db, SITE, all(net), at(0))).toEqual({ sent: 0, failed: 1 });
    expect((await connectedAccounts(db))[0]!.error).toBe("vuelve a conectarla");
  });

  it("doesn't publish long after the time, nor on a disconnected account", async () => {
    const account = await plan(at(-180));
    const net = fake();
    await publishDirect(db, SITE, all(net), at(0));
    expect((await post()).status).toBe("failed");
    await disconnectAccount(db, account.id);
    await db.update(socialPosts).set({ status: "planned", scheduledAt: at(0) });
    await publishDirect(db, SITE, all(net), at(0));
    expect((await post()).status).toBe("failed");
    expect(net.prepare).not.toHaveBeenCalled();
  });

  it("leaves what's to be published by hand alone", async () => {
    await plan(at(0));
    await db.update(socialPosts).set({ accountId: null });
    const net = fake();
    await publishDirect(db, SITE, all(net), at(0));
    expect(net.prepare).not.toHaveBeenCalled();
    expect((await post()).status).toBe("planned");
  });
});

describe("accounts and keys", () => {
  it("keeps several per network, and connecting one again updates it", async () => {
    const one = (externalId: string, name: string) => saveAccounts(db, "instagram", [{ externalId, name, tokens: { access: "secreto" }, expiresAt: null }], null as never);
    await one("1", "@nanudi");
    await one("2", "@hermano");
    await one("1", "@nanudi.es");
    const accounts = await connectedAccounts(db);
    expect(accounts.map((a) => a.name)).toEqual(["@hermano", "@nanudi.es"]);
    expect(JSON.stringify(accounts)).not.toContain("secreto");
  });

  it("encrypts the keys and keeps the secret when it's left empty", async () => {
    expect(await saveAppKeys(db, "tiktok", { id: "k", secret: "" }, null as never)).toBe(false);
    expect(await saveAppKeys(db, "tiktok", { id: "k", secret: "shh" }, null as never)).toBe(true);
    expect(await saveAppKeys(db, "tiktok", { id: "k", secret: "" }, null as never)).toBe(true);
    expect(await appKeys(db, "tiktok")).toMatchObject({ id: "k", secret: "shh" });
    expect(JSON.stringify(await appsInfo(db))).not.toContain("shh");
  });

  it("doesn't take as saved Instagram keys that can't work", async () => {
    await saveAppKeys(db, "instagram", { id: "alguien@example.com", secret: "x" }, null as never);
    expect(await appKeys(db, "instagram")).toBeNull();
    expect((await appsInfo(db)).instagram).toBeUndefined();
    await saveAppKeys(db, "instagram", { id: "1", secret: "x", configId: "2" }, null as never);
    expect((await appsInfo(db)).instagram).toEqual({ id: "1", configId: "2" });
    // Signing in on Instagram itself has its own keys, and no configuration.
    await saveAppKeys(db, "instagram-login", { id: "3", secret: "y" }, null as never);
    expect(await appKeys(db, "instagram-login")).toEqual({ id: "3", secret: "y", configId: undefined });
    expect((await appKeys(db, "instagram"))?.secret).toBe("x");
  });

  it("keeps the accounts to choose from for a while, encrypted and per person", async () => {
    const [me] = await db.insert(adminUsers).values({ email: "a@b.c", name: "A", role: "owner", passwordHash: "x" }).returning();
    await savePending(db, "instagram", [{ externalId: "1", name: "@a", tokens: { access: "secreto" }, expiresAt: at(60) }], me!.id, NOW);
    expect(await pendingAccounts(db, me!.id, NOW)).toEqual({ network: "instagram", found: [{ externalId: "1", name: "@a", tokens: { access: "secreto" }, expiresAt: at(60) }] });
    expect(JSON.stringify(await db.select().from(settings))).not.toContain("secreto");
    expect(await pendingAccounts(db, me!.id + 1, NOW)).toBeNull();
    expect(await pendingAccounts(db, me!.id, at(16))).toBeNull();
    await clearPending(db, me!.id);
    expect(await pendingAccounts(db, me!.id, NOW)).toBeNull();
  });

  it("renews a token about to expire and stores the new one", async () => {
    await saveAppKeys(db, "tiktok", { id: "k", secret: "shh" }, null as never);
    await saveAccounts(db, "tiktok", [{ externalId: "1", name: "n", tokens: { access: "old", refresh: "r1" }, expiresAt: at(-60) }], null as never);
    const refresh = vi.fn(async () => ({ tokens: { access: "new", refresh: "r2" }, expiresAt: at(120) }));
    await renewAccounts(db, all(fake({ refresh, refreshBeforeMs: 60_000 })), NOW);
    await renewAccounts(db, all(fake({ refresh, refreshBeforeMs: 60_000 })), NOW);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledWith(expect.anything(), { access: "old", refresh: "r1" });
  });

  it("asks an account signed in on Instagram there, and renews it with that login's keys", async () => {
    await saveAppKeys(db, "instagram-login", { id: "3", secret: "y" }, null as never);
    await plan(at(5));
    await saveAccounts(db, "instagram", [{ externalId: "9", name: "@a", tokens: { access: "old", via: "instagram" }, expiresAt: at(60) }], null as never);
    const refresh = vi.fn(async () => ({ tokens: { access: "new", via: "instagram" as const }, expiresAt: at(120) }));
    const prepare = vi.fn(async () => "remote");
    await publishDirect(db, SITE, all(fake({ refresh, refreshBeforeMs: 120 * 60_000, prepare })), NOW);
    expect(refresh).toHaveBeenCalledWith({ id: "3", secret: "y", configId: undefined }, { access: "old", via: "instagram" });
    expect(prepare).toHaveBeenCalledWith({ externalId: "9", token: "new", via: "instagram" }, expect.anything());
  });
});

describe("what each network is asked", () => {
  const to = { externalId: "9", token: "tok" };
  const reel = { kind: "reel" as const, text: "hola", media: ["https://x/a.mp4"], cover: "https://x/a.jpg", coverMs: null };
  const carousel = { ...reel, kind: "carousel" as const, media: ["https://x/1.jpg", "https://x/2.jpg"], cover: null };

  function answers(...bodies: unknown[]) {
    const calls: { url: string; body: Record<string, unknown>; headers: Record<string, string> }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
      const body = typeof init.body === "string" ? JSON.parse(init.body) : Object.fromEntries((init.body as URLSearchParams | undefined) ?? []);
      calls.push({ url, body, headers: (init.headers ?? {}) as Record<string, string> });
      const next = bodies.shift() as { status?: number; json?: unknown };
      return new Response(JSON.stringify(next.json ?? next), { status: next.status ?? 200 });
    });
    return calls;
  }

  it("Instagram: a reel with its cover, and a carousel from its pictures", async () => {
    const room = { data: [{ quota_usage: 1, config: { quota_total: 50 } }] };
    let calls = answers(room, { id: "c1" });
    expect(await networks.instagram.prepare(to, reel)).toBe("c1");
    expect(calls[1]).toMatchObject({ url: "https://graph.facebook.com/v26.0/9/media", body: { media_type: "REELS", video_url: "https://x/a.mp4", cover_url: "https://x/a.jpg", caption: "hola" } });
    calls = answers(room, { id: "a" }, { id: "b" }, { id: "c2" });
    expect(await networks.instagram.prepare(to, carousel)).toBe("c2");
    expect(calls[3]!.body).toMatchObject({ media_type: "CAROUSEL", children: "a,b" });
  });

  it("Instagram: stops at the day's limit", async () => {
    answers({ data: [{ quota_usage: 50, config: { quota_total: 50 } }] });
    await expect(networks.instagram.prepare(to, reel)).rejects.toMatchObject({ kind: "refused", message: expect.stringContaining("50") });
  });

  it("Instagram: signs in with the configuration and finds every account", async () => {
    const app = { id: "1", secret: "shh", configId: "2" };
    const url = new URL(networks.instagram.authorizeUrl(app, "https://nanudi.es/cb", "st"));
    expect(url.origin + url.pathname).toBe("https://www.facebook.com/dialog/oauth");
    expect(Object.fromEntries(url.searchParams)).toEqual({ client_id: "1", config_id: "2", redirect_uri: "https://nanudi.es/cb", response_type: "code", prompt: "login", state: "st" });

    const calls = answers({ access_token: "sys" }, { data: [{ id: "10", username: "a" }], paging: { cursors: { after: "x" } } }, { data: [{ id: "11", username: "b" }], paging: { cursors: { after: "x" } } });
    expect(await networks.instagram.connect(app, "code", "https://nanudi.es/cb")).toEqual([
      { externalId: "10", name: "@a", tokens: { access: "sys" }, expiresAt: null },
      { externalId: "11", name: "@b", tokens: { access: "sys" }, expiresAt: null },
    ]);
    expect(new URL(calls[2]!.url).searchParams.get("after")).toBe("x");

    answers({ access_token: "sys", expires_in: 60 }, { data: [] });
    await expect(networks.instagram.connect(app, "code", "https://nanudi.es/cb")).rejects.toMatchObject({ kind: "refused", message: expect.stringContaining("ninguna cuenta") });
  });

  it("Instagram: signs in on Instagram itself, one account each time, and is asked there", async () => {
    const app = { id: "3", secret: "y" };
    const url = new URL(logins["instagram-login"].authorizeUrl(app, "https://nanudi.es/cb", "st"));
    expect(url.origin + url.pathname).toBe("https://www.instagram.com/oauth/authorize");
    expect(url.searchParams.get("force_reauth")).toBe("true");

    const calls = answers({ data: [{ access_token: "short" }] }, { access_token: "long", expires_in: 3600 }, { user_id: 17, username: "otra" });
    expect(await logins["instagram-login"].connect(app, "code", "https://nanudi.es/cb")).toEqual([
      { externalId: "17", name: "@otra", tokens: { access: "long", via: "instagram" }, expiresAt: expect.any(Date) },
    ]);
    expect(calls[0]).toMatchObject({ url: "https://api.instagram.com/oauth/access_token", body: { grant_type: "authorization_code", code: "code" } });

    const room = { data: [{ quota_usage: 1, config: { quota_total: 50 } }] };
    const posted = answers(room, { id: "c1" });
    await networks.instagram.prepare({ ...to, via: "instagram" }, reel);
    expect(posted.map((c) => new URL(c.url).origin)).toEqual(["https://graph.instagram.com", "https://graph.instagram.com"]);

    answers({ access_token: "renewed", expires_in: 3600 });
    expect((await networks.instagram.refresh!(app, { access: "long", via: "instagram" })).tokens).toEqual({ access: "renewed", via: "instagram" });
    // A Unified Login token isn't renewed: it's connected again.
    await expect(networks.instagram.refresh!(app, { access: "sys" })).rejects.toMatchObject({ kind: "auth" });
  });

  it("Facebook: uploads the reel from its address, then publishes it", async () => {
    let calls = answers({ video_id: "v", upload_url: "https://rupload.facebook.com/video-upload/v26.0/v" }, { success: true });
    expect(await networks.facebook.prepare(to, reel)).toBe("video:v");
    expect(calls[1]).toMatchObject({ url: "https://rupload.facebook.com/video-upload/v26.0/v", headers: { file_url: "https://x/a.mp4" } });
    calls = answers({ success: true });
    expect(await networks.facebook.publish(to, "video:v", reel)).toBe(false);
    expect(calls[0]!.body).toMatchObject({ upload_phase: "finish", video_state: "PUBLISHED", video_id: "v" });
    calls = answers({ id: "p" });
    expect(await networks.facebook.publish(to, "photos:1,2", carousel)).toBe(true);
    expect(calls[0]!.body).toMatchObject({ "attached_media[1]": '{"media_fbid":"2"}', message: "hola" });
  });

  it("TikTok: sends a draft, and explains its refusals", async () => {
    const calls = answers({ data: { publish_id: "t" }, error: { code: "ok" } });
    expect(await networks.tiktok.prepare(to, reel)).toBe("t");
    expect(calls[0]!.url).toContain("/post/publish/inbox/video/init/");
    answers({ status: 403, json: { error: { code: "spam_risk_too_many_pending_share" } } });
    await expect(networks.tiktok.prepare(to, reel)).rejects.toMatchObject({ kind: "refused", message: expect.stringContaining("5 borradores") });
  });

  it("TikTok through Buffer: finds the account and publishes at once", async () => {
    let calls = answers({ data: { account: { organizations: [{ id: "o" }] } } }, { data: { channels: [{ id: "c1", name: "nanudi_shop", service: "tiktok" }, { id: "c2", name: "Nanudi", service: "facebook" }] } });
    const [found, ...others] = await bufferAccounts("key");
    expect(others).toEqual([]);
    expect(found).toMatchObject({ externalId: "buffer:c1", name: "nanudi_shop (por Buffer)", tokens: { access: "key", via: "buffer" } });
    expect(calls).toHaveLength(2);

    const account = { externalId: "buffer:c1", token: "key", via: "buffer" as const };
    calls = answers({ data: { createPost: { post: { id: "p" } } } });
    expect(await networks.tiktok.prepare(account, reel)).toBe("p");
    expect(calls[0]!.url).toContain("api.buffer.com");
    answers({ data: { createPost: { message: "no" } } });
    await expect(networks.tiktok.prepare(account, reel)).rejects.toMatchObject({ kind: "refused" });
    answers({ status: 401, json: {} });
    await expect(networks.tiktok.prepare(account, reel)).rejects.toMatchObject({ kind: "auth" });
    answers({ status: 500, json: {} });
    await expect(networks.tiktok.prepare(account, reel)).rejects.toMatchObject({ kind: "unsure", message: expect.stringContaining("Mira en Buffer") });

    answers({ data: { post: { status: "sending", error: null } } });
    expect(await networks.tiktok.check(account, "p")).toEqual({ state: "processing" });
    answers({ data: { post: { status: "sent", error: null } } });
    expect(await networks.tiktok.check(account, "p")).toEqual({ state: "published" });
    answers({ data: { post: { status: "error", error: { message: "x" } } } });
    expect(await networks.tiktok.check(account, "p")).toMatchObject({ state: "error" });
  });

  it("tells an expired authorisation from a server fault", async () => {
    answers({ status: 400, json: { error: { code: 190, message: "expired" } } });
    await expect(networks.instagram.check(to, "c")).rejects.toMatchObject({ kind: "auth" });
    answers({ status: 500, json: { error: { message: "oops" } } });
    await expect(networks.instagram.check(to, "c")).rejects.toMatchObject({ kind: "unsure" });
  });
});
