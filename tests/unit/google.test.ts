import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { DB } from "@/db";
import { adminSessions, adminUsers, settings } from "@/db/schema";
import { testDb } from "./helpers/db";

// Signing in to the admin with Google: the whole round trip, with Google itself faked.

const jar = new Map<string, string>();
const ctx = vi.hoisted(() => ({ db: undefined as unknown }));
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string, options?: { maxAge?: number }) => void (options?.maxAge === 0 ? jar.delete(name) : jar.set(name, value)),
    delete: (name: string) => void jar.delete(name),
  }),
  headers: async () => new Headers(),
}));
vi.mock("@/db", async (original) => ({ ...(await original<object>()), getDb: async () => ctx.db }));

import { GET as callback } from "@/app/api/admin/google/callback/route";
import { GET as start } from "@/app/api/admin/google/route";
import { googleClientId, saveGoogleKeys, startGoogle } from "@/lib/admin/google";
import { createSession } from "@/lib/admin/session";

let db: DB;
let dispose: () => Promise<void>;
let ana: number;

beforeEach(async () => {
  vi.stubEnv("ADMIN_SECRET", "test-admin-secret-0123456789abcdefghij");
  vi.spyOn(console, "error").mockImplementation(() => {});
  jar.clear();
  ({ db, dispose } = await testDb());
  ctx.db = db;
  ana = await person("ana@nanudi.es", "g-ana");
  await saveGoogleKeys("client", "secret", ana);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  await dispose();
});

async function person(email: string, googleSub: string | null, over: Partial<typeof adminUsers.$inferInsert> = {}) {
  const [user] = await db
    .insert(adminUsers)
    .values({ email, name: email, role: "owner", passwordHash: "x", totpEnabled: true, googleSub, ...over })
    .returning({ id: adminUsers.id });
  return user!.id;
}

/** Google's side: answers the code with an ID token for `sub`, for the attempt in `authorizeUrl`. */
function google(authorizeUrl: string, sub: string, over: Record<string, unknown> = {}) {
  const sent = new URL(authorizeUrl).searchParams;
  const claims = { iss: "https://accounts.google.com", aud: "client", sub, email: "ana@gmail.com", nonce: sent.get("nonce"), exp: Date.now() / 1000 + 600, ...over };
  const token = `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ id_token: token })));
  return sent.get("state")!;
}
const come = async (query: Record<string, string>) => {
  const res = await callback(new NextRequest(`https://nanudi.es/api/admin/google/callback?${new URLSearchParams(query)}`));
  const to = new URL(res.headers.get("location")!);
  return to.pathname + to.search;
};
const go = async () => (await start()).headers.get("location")!;
const sessions = () => db.select().from(adminSessions);

describe("signing in", () => {
  it("takes the place of the password and the code", async () => {
    const state = google(await go(), "g-ana");
    expect(await come({ state, code: "c" })).toBe("/admin");
    expect(await sessions()).toMatchObject([{ userId: ana, stage: "full" }]);
  });

  it("stops at two-factor when it was reset", async () => {
    await db.update(adminUsers).set({ totpEnabled: false }).where(eq(adminUsers.id, ana));
    const state = google(await go(), "g-ana");
    expect(await come({ state, code: "c" })).toBe("/admin/2fa");
    expect(await sessions()).toMatchObject([{ userId: ana, stage: "password" }]);
  });

  it("refuses an account nobody connected, even with the email of someone on the team", async () => {
    await person("luis@gmail.com", null);
    const state = google(await go(), "g-luis", { email: "luis@gmail.com", email_verified: true });
    expect(await come({ state, code: "c" })).toBe("/admin/login?google=unknown");
    expect(await sessions()).toEqual([]);
  });

  it("refuses a disabled person", async () => {
    await db.update(adminUsers).set({ disabledAt: new Date() }).where(eq(adminUsers.id, ana));
    const state = google(await go(), "g-ana");
    expect(await come({ state, code: "c" })).toBe("/admin/login?google=unknown");
  });

  it("refuses an answer this browser didn't ask for, and a repeated one", async () => {
    const state = google(await go(), "g-ana");
    expect(await come({ state: "other", code: "c" })).toBe("/admin/login?google=expired");
    expect(await come({ state, code: "c" })).toBe("/admin/login?google=expired");
    expect(await sessions()).toEqual([]);
  });

  it.each([
    ["another app", { aud: "other" }],
    ["another attempt", { nonce: "other" }],
    ["another issuer", { iss: "https://evil.example" }],
    ["the past", { exp: 1 }],
  ])("refuses a token for %s", async (_, over) => {
    const state = google(await go(), "g-ana", over);
    expect(await come({ state, code: "c" })).toBe("/admin/login?google=failed");
    expect(await sessions()).toEqual([]);
  });

  it("is off without keys", async () => {
    await db.delete(settings).where(eq(settings.key, "google_login"));
    expect(await googleClientId()).toBeNull();
    expect(await go()).toContain("/admin/login?google=off");
  });
});

it("stores the secret encrypted", async () => {
  const [row] = await db.select().from(settings).where(eq(settings.key, "google_login"));
  expect(row!.value).toMatchObject({ id: "client" });
  expect(JSON.stringify(row!.value)).not.toContain('"secret"');
});

describe("connecting an account", () => {
  it("links it to the signed-in person", async () => {
    const luis = await person("luis@nanudi.es", null);
    await createSession(luis, "full");
    const state = google((await startGoogle(luis))!, "g-luis", { email: "luis@gmail.com" });
    expect(await come({ state, code: "c" })).toBe("/admin/account?google=connected");
    expect(await db.select().from(adminUsers).where(eq(adminUsers.id, luis))).toMatchObject([{ googleSub: "g-luis", googleEmail: "luis@gmail.com" }]);
  });

  it("needs that person's session, and an account no one else uses", async () => {
    const luis = await person("luis@nanudi.es", null);
    let state = google((await startGoogle(luis))!, "g-luis");
    expect(await come({ state, code: "c" })).toBe("/admin/account?google=expired");
    await createSession(luis, "full");
    state = google((await startGoogle(luis))!, "g-ana");
    expect(await come({ state, code: "c" })).toBe("/admin/account?google=taken");
    expect(await db.select().from(adminUsers).where(eq(adminUsers.id, luis))).toMatchObject([{ googleSub: null }]);
  });
});
