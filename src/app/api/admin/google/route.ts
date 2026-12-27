import { NextResponse } from "next/server";
import { adminUrl, startGoogle } from "@/lib/admin/google";

export const dynamic = "force-dynamic";

/** «Continuar con Google» on the sign-in page. */
export async function GET() {
  return NextResponse.redirect((await startGoogle()) ?? adminUrl("/admin/login?google=off"));
}
