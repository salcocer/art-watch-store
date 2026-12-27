import "server-only";
import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { getDb } from "@/db";
import { settings } from "@/db/schema";
import { decrypt, encrypt, newToken } from "./crypto";

// Signing in with Google, in place of the password (the authenticator code still follows).
// /api/admin/google sends the person to Google, which sends them back to
// /api/admin/google/callback. Only a Google account its owner connected in Mi cuenta
// gets in, recognised by Google's permanent id: an email address can change hands.
// https://developers.google.com/identity/openid-connect/openid-connect

const FLOW_COOKIE = "nanudi_google";
const FLOW_PATH = "/api/admin/google";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://nanudi.es").replace(/\/$/, "");

/** The address registered in Google Cloud: it must match to the letter. */
export const googleCallbackUrl = () => `${SITE}${FLOW_PATH}/callback`;
export const adminUrl = (path: string) => `${SITE}${path}`;

// The shop's registration with Google, pasted in Ajustes → Equipo. The secret is stored encrypted.
const KEYS_SETTING = "google_login";
type StoredKeys = { id: string; secretEnc: string };

async function storedKeys() {
  const db = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, KEYS_SETTING));
  return (row?.value as StoredKeys | undefined) ?? null;
}

async function keys() {
  const stored = await storedKeys();
  return stored && { id: stored.id, secret: decrypt(stored.secretEnc) };
}

/** The saved client's id, which isn't secret; null while there are no keys and the button is hidden. */
export const googleClientId = async () => (await storedKeys())?.id ?? null;

export async function saveGoogleKeys(id: string, secret: string, adminId: number) {
  const db = await getDb();
  const value: StoredKeys = { id, secretEnc: encrypt(secret) };
  await db
    .insert(settings)
    .values({ key: KEYS_SETTING, value, updatedBy: adminId })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: new Date(), updatedBy: adminId } });
}

type Flow = {
  state: string;
  nonce: string;
  verifier: string;
  /** Set when a signed-in person is connecting their Google account; missing when signing in. */
  connect?: number;
};

/** Remembers this attempt in a cookie and returns Google's address for it; null without keys. */
export async function startGoogle(connect?: number): Promise<string | null> {
  const app = await keys();
  if (!app) return null;
  const flow: Flow = { state: newToken().token, nonce: newToken().token, verifier: newToken().token, connect };
  // Encrypted, so nobody can turn a sign-in into a connection and skip the password check.
  (await cookies()).set(FLOW_COOKIE, encrypt(JSON.stringify(flow)), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: FLOW_PATH,
    maxAge: 10 * 60,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: app.id,
    redirect_uri: googleCallbackUrl(),
    response_type: "code",
    scope: "openid email",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: createHash("sha256").update(flow.verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  })}`;
}

/** The attempt this browser started, if it matches what Google sent back. Works once. */
export async function finishGoogle(state: string | null): Promise<Flow | null> {
  const store = await cookies();
  const value = store.get(FLOW_COOKIE)?.value;
  store.set(FLOW_COOKIE, "", { path: FLOW_PATH, maxAge: 0 });
  if (!value || !state) return null;
  try {
    const flow = JSON.parse(decrypt(value)) as Flow;
    return flow.state === state ? flow : null;
  } catch {
    return null;
  }
}

/** Swaps Google's code for the account behind it. Throws when anything doesn't add up. */
export async function googleAccount(code: string, flow: Flow): Promise<{ sub: string; email: string }> {
  const app = await keys();
  if (!app) throw new Error("Google sign-in isn't configured");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: app.id,
      client_secret: app.secret,
      redirect_uri: googleCallbackUrl(),
      code_verifier: flow.verifier,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string };
  if (!res.ok || !body.id_token) throw new Error(`Google answered ${res.status} ${body.error ?? ""}`);

  // The token comes straight from Google over HTTPS, so its signature needs no check; its contents do.
  const claims = JSON.parse(Buffer.from(body.id_token.split(".")[1] ?? "", "base64url").toString("utf8")) as Record<string, unknown>;
  const issuerOk = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
  if (!issuerOk || claims.aud !== app.id || claims.nonce !== flow.nonce || !(Number(claims.exp) * 1000 > Date.now())) {
    throw new Error("Google's ID token isn't for this sign-in");
  }
  if (typeof claims.sub !== "string" || !claims.sub) throw new Error("Google's ID token has no account");
  return { sub: claims.sub, email: typeof claims.email === "string" ? claims.email : "" };
}
