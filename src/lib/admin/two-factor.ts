import "server-only";
import { eq } from "drizzle-orm";
import QRCode from "qrcode";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { decrypt, encrypt, newTotpSecret, otpauthUrl } from "./crypto";

/**
 * The authenticator secret waiting to be confirmed for this person, creating
 * one if needed, with its QR code. Never used once two-factor is confirmed.
 */
export async function pendingTwoFactor(user: { id: number; email: string; totpSecret: string | null; totpEnabled: boolean }) {
  if (user.totpEnabled) throw new Error("Two-factor is already set up");
  let secret = user.totpSecret ? decrypt(user.totpSecret) : null;
  if (!secret) {
    secret = newTotpSecret();
    const db = await getDb();
    await db.update(adminUsers).set({ totpSecret: encrypt(secret) }).where(eq(adminUsers.id, user.id));
  }
  const url = otpauthUrl(secret, user.email);
  return { secret, qr: await QRCode.toDataURL(url, { margin: 1, width: 400 }) };
}
