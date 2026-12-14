import "server-only";
import { and, eq, gt, lt } from "drizzle-orm";
import { cookies, headers } from "next/headers";
import { clientAddress } from "@/lib/http";
import { getDb } from "@/db";
import { adminSessions } from "@/db/schema";
import { newToken, sha256 } from "./crypto";

export const SESSION_COOKIE = "nanudi_admin";

const FULL_MS = 7 * 24 * 60 * 60 * 1000;
/** Between the password and the authenticator code. */
const PASSWORD_MS = 10 * 60 * 1000;

export type Stage = "password" | "full";

/** Starts a session and sets its cookie. Only the token's hash is stored. */
export async function createSession(userId: number, stage: Stage) {
  const db = await getDb();
  const h = await headers();
  const { token, hash } = newToken();
  const expiresAt = new Date(Date.now() + (stage === "full" ? FULL_MS : PASSWORD_MS));
  await db.insert(adminSessions).values({
    id: hash,
    userId,
    stage,
    expiresAt,
    ip: clientAddress(h),
    userAgent: h.get("user-agent")?.slice(0, 300) ?? null,
  });
  // Tidy up: expired sessions of anyone.
  await db.delete(adminSessions).where(lt(adminSessions.expiresAt, new Date()));
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

/** The session behind the request's cookie, if it exists and hasn't expired. */
export async function readSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const db = await getDb();
  const [session] = await db
    .select()
    .from(adminSessions)
    .where(and(eq(adminSessions.id, sha256(token)), gt(adminSessions.expiresAt, new Date())));
  return session ?? null;
}

export async function endSession() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    const db = await getDb();
    await db.delete(adminSessions).where(eq(adminSessions.id, sha256(token)));
  }
  store.delete(SESSION_COOKIE);
}

/** Signs a person out everywhere (password change, disabled account, reset 2FA). */
export async function endAllSessions(userId: number) {
  const db = await getDb();
  await db.delete(adminSessions).where(eq(adminSessions.userId, userId));
}
