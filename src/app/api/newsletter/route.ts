import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { subscribers } from "@/db/schema";
import { parseBody } from "@/lib/http";
import { newsletterRequest } from "@/lib/schemas";

// Newsletter sign-ups, saved with the date of consent (Admin → Marketing → Newsletter).
export async function POST(request: Request) {
  const parsed = await parseBody(request, newsletterRequest);
  if ("response" in parsed) return parsed.response;
  const { email, lang, source } = parsed.data;
  const db = await getDb();
  const address = email.toLowerCase();
  const [existing] = await db.select().from(subscribers).where(eq(subscribers.email, address));
  if (!existing) await db.insert(subscribers).values({ email: address, locale: lang, source: source ?? "site" });
  // Signing up again after unsubscribing counts as new consent.
  else if (existing.unsubscribedAt) await db.update(subscribers).set({ unsubscribedAt: null, consentAt: new Date() }).where(eq(subscribers.id, existing.id));
  return NextResponse.json({ ok: true });
}
