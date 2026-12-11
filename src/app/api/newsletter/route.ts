import { NextResponse } from "next/server";
import { jsonError, parseBody } from "@/lib/http";
import { mailEnabled, sendToShop } from "@/lib/mail";
import { newsletterRequest } from "@/lib/schemas";

// Newsletter sign-ups. Until a mailing-list tool is connected, each sign-up is
// emailed to the shop so you can add it by hand.
export async function POST(request: Request) {
  const parsed = await parseBody(request, newsletterRequest);
  if ("response" in parsed) return parsed.response;

  if (!mailEnabled()) return jsonError("Newsletter is offline", 503);
  try {
    await sendToShop(`Nueva suscripción: ${parsed.data.email}`, `Email: ${parsed.data.email}`, parsed.data.email);
  } catch (error) {
    console.error("newsletter email failed", error);
    return jsonError("Send failed", 502);
  }
  return NextResponse.json({ ok: true });
}
