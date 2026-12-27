import { and, eq, isNull, ne } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb } from "@/db";
import { adminUsers } from "@/db/schema";
import { audit } from "@/lib/admin/audit";
import { getAdmin } from "@/lib/admin/dal";
import { adminUrl, finishGoogle, googleAccount } from "@/lib/admin/google";
import { createSession, endSession } from "@/lib/admin/session";

/** Where Google sends the person back, to sign in or to connect their account (Mi cuenta). */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const flow = await finishGoogle(q.get("state"));
  const back = (result: string) => NextResponse.redirect(adminUrl(`${flow?.connect ? "/admin/account" : "/admin/login"}?google=${result}`));
  if (!flow) return back("expired");
  const code = q.get("code");
  if (!code) return back("cancelled");

  let google;
  try {
    google = await googleAccount(code, flow);
  } catch (e) {
    console.error("google sign-in", e instanceof Error ? e.message : e);
    return back("failed");
  }

  const db = await getDb();
  if (flow.connect) {
    const admin = await getAdmin();
    if (admin?.id !== flow.connect) return back("expired");
    const [other] = await db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(and(eq(adminUsers.googleSub, google.sub), ne(adminUsers.id, admin.id)));
    if (other) return back("taken");
    await db.update(adminUsers).set({ googleSub: google.sub, googleEmail: google.email }).where(eq(adminUsers.id, admin.id));
    await audit(admin.id, "auth.google_connected", undefined, { email: google.email });
    return back("connected");
  }

  const [user] = await db
    .select({ id: adminUsers.id, totpEnabled: adminUsers.totpEnabled })
    .from(adminUsers)
    .where(and(eq(adminUsers.googleSub, google.sub), isNull(adminUsers.disabledAt)));
  if (!user) return back("unknown");
  // Google stands in for the password and the code. Only someone whose two-factor
  // was reset stops to set it up again, since their password still needs it.
  await endSession();
  if (!user.totpEnabled) {
    await createSession(user.id, "password");
    return NextResponse.redirect(adminUrl("/admin/2fa"));
  }
  await createSession(user.id, "full");
  await db.update(adminUsers).set({ lastLoginAt: new Date() }).where(eq(adminUsers.id, user.id));
  await audit(user.id, "auth.login", undefined, { with: "google" });
  return NextResponse.redirect(adminUrl("/admin"));
}
