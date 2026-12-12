import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { z } from "zod";
import { can, getAdmin } from "@/lib/admin/dal";
import { renderMockup } from "@/lib/admin/mockup";
import { isOurUpload, storeFile } from "@/lib/admin/storage";
import { jsonError } from "@/lib/http";

const body = z.object({
  art: z.string().min(1).max(500),
  model: z.enum(["leather", "steel"]),
  zoom: z.number().min(1).max(4).default(1),
  dx: z.number().min(-1).max(1).default(0),
  dy: z.number().min(-1).max(1).default(0),
  save: z.boolean().default(false),
});

async function loadArt(url: string) {
  if (url.startsWith("/uploads/")) return readFile(path.join(process.cwd(), "public", url));
  const res = await fetch(url);
  if (!res.ok) throw new Error("Couldn't load the artwork");
  return Buffer.from(await res.arrayBuffer());
}

// Renders a product mockup from an uploaded artwork: a preview (JPEG) or, with
// save, a stored product photo ({ url }).
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return jsonError("Bad origin", 403);
  const admin = await getAdmin();
  if (!admin || !(can(admin.role, "products") || can(admin.role, "products.photos"))) return jsonError("Not allowed", 403);
  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError("Bad request", 400);
  const { art, model, zoom, dx, dy, save } = parsed.data;
  if (!isOurUpload(art)) return jsonError("Upload the artwork first", 400);
  try {
    const jpeg = await renderMockup(await loadArt(art), model, { zoom, dx, dy });
    if (!save) return new NextResponse(new Uint8Array(jpeg), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "no-store" } });
    const saved = await storeFile(jpeg, `product/mockup-${crypto.randomUUID()}.jpg`, "image/jpeg", "product", admin.id, 2000, 2000);
    return NextResponse.json(saved);
  } catch (error) {
    console.error("mockup failed", error);
    return jsonError("Couldn't make the mockup", 422);
  }
}
