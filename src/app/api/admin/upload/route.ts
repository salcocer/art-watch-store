import { NextResponse } from "next/server";
import { can, getAdmin, type Permission } from "@/lib/admin/dal";
import { saveImage, type Purpose } from "@/lib/admin/storage";
import { jsonError } from "@/lib/http";

// Image uploads from the admin panel. The browser shrinks photos before sending
// them (src/components/admin/image-upload.tsx), so they stay small.

const NEEDS: Record<Purpose, Permission[]> = {
  product: ["products", "products.photos"],
  carousel: ["products", "products.photos"],
  artwork: ["products", "products.photos"],
  finished: ["production"],
  sketch: ["commissions"],
  reference: ["commissions"],
  banner: ["products", "marketing"],
  hero: ["marketing"],
  blog: ["content"],
};

export async function POST(request: Request) {
  // Same-site requests only (the session cookie is SameSite=Lax; this closes the rest).
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return jsonError("Bad origin", 403);

  const admin = await getAdmin();
  if (!admin) return jsonError("Sign in again", 401);
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const purpose = String(form?.get("purpose") ?? "") as Purpose;
  if (!NEEDS[purpose]) return jsonError("Unknown purpose", 400);
  if (!NEEDS[purpose].some((p) => can(admin.role, p))) return jsonError("Not allowed", 403);
  if (!(file instanceof File) || !file.type.startsWith("image/")) return jsonError("Send an image", 400);
  if (file.size > 4 * 1024 * 1024) return jsonError("Image too large", 413);

  try {
    const saved = await saveImage(new Uint8Array(await file.arrayBuffer()), purpose, admin.id);
    return NextResponse.json(saved);
  } catch (error) {
    console.error("upload failed", error);
    return jsonError("Couldn't read that image", 422);
  }
}
