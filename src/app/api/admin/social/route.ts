import { NextResponse } from "next/server";
import { can, getAdmin } from "@/lib/admin/dal";
import { storeFile } from "@/lib/admin/storage";
import { jsonError } from "@/lib/http";

// Keeps the reels (MP4) and carousel images (JPEG) made in the browser, as they are.

const MAX = 60 * 1024 * 1024;

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return jsonError("Bad origin", 403);
  const admin = await getAdmin();
  if (!admin) return jsonError("Sign in again", 401);
  if (!can(admin.role, "products") && !can(admin.role, "products.photos")) return jsonError("Not allowed", 403);
  const file = (await request.formData().catch(() => null))?.get("file");
  if (!(file instanceof File)) return jsonError("Send a file", 400);
  if (file.size > MAX) return jsonError("File too large", 413);
  const data = new Uint8Array(await file.arrayBuffer());
  // Checked by content, not by what the browser says it is.
  const video = String.fromCharCode(...data.subarray(4, 8)) === "ftyp";
  if (!video && !(data[0] === 0xff && data[1] === 0xd8)) return jsonError("Only MP4 or JPEG", 415);
  const type = video ? "video/mp4" : "image/jpeg";
  const { url } = await storeFile(data, `social/${crypto.randomUUID()}.${video ? "mp4" : "jpg"}`, type, "social", admin.id);
  return NextResponse.json({ url });
}
