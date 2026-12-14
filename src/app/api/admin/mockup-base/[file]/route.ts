import { can, getAdmin } from "@/lib/admin/dal";
import { MOCKUP_PHOTO_DATA } from "@/lib/admin/mockup-photos";
import { jsonError } from "@/lib/http";

// The base watch photos the mockup maker draws on (src/lib/admin/mockup.ts), for
// signed-in admins only: they're other sellers' listing photos, not ours to publish.
export async function GET(_request: Request, ctx: RouteContext<"/api/admin/mockup-base/[file]">) {
  const admin = await getAdmin();
  if (!admin || !(can(admin.role, "products") || can(admin.role, "products.photos"))) return jsonError("Not allowed", 403);
  const data = MOCKUP_PHOTO_DATA[(await ctx.params).file];
  if (!data) return jsonError("Not found", 404);
  return new Response(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, max-age=86400" },
  });
}
