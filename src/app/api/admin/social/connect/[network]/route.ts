import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { newToken } from "@/lib/admin/crypto";
import { can, getAdmin } from "@/lib/admin/dal";
import { appKeys } from "@/lib/admin/direct";
import { logins } from "@/lib/admin/networks";
import { accountsPage, asConnector, callbackUrl, STATE_COOKIE } from "@/lib/admin/social-oauth";
import { jsonError } from "@/lib/http";

/** Sends the person to Instagram, Facebook or TikTok to authorise the shop. */
export async function GET(_: Request, { params }: { params: Promise<{ network: string }> }) {
  const admin = await getAdmin();
  if (!admin) return jsonError("Sign in again", 401);
  if (!can(admin.role, "marketing")) return jsonError("Not allowed", 403);
  const connector = asConnector((await params).network);
  if (!connector) return jsonError("Unknown network", 404);
  const app = await appKeys(await getDb(), connector);
  if (!app) return NextResponse.redirect(accountsPage({ error: "Primero guarda las claves de esa red." }));

  const { token } = newToken();
  const response = NextResponse.redirect(logins[connector].authorizeUrl(app, callbackUrl(connector), token));
  // Compared on the way back, so nobody can slip in an account of their own.
  response.cookies.set(STATE_COOKIE, `${connector}.${token}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/admin/social",
    maxAge: 15 * 60,
  });
  return response;
}
