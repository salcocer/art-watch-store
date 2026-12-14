import { getCloudflareContext } from "@opennextjs/cloudflare";
import { isUploadKey } from "@/lib/uploads";

// Serves photos uploaded in the admin panel from the R2 bucket, at /files/<key>.
// In production the bucket's own domain (UPLOADS_PUBLIC_URL) is used instead,
// but these addresses keep working, and they're what local development uses.
export async function GET(request: Request, ctx: RouteContext<"/files/[...key]">) {
  const key = (await ctx.params).key.join("/");
  if (!isUploadKey(key)) return new Response("Not found", { status: 404 });
  const { env } = await getCloudflareContext({ async: true });
  const object = await env.UPLOADS.get(key, { onlyIf: request.headers });
  if (!object) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  // A conditional request that matched: the browser's copy is current.
  if (!("body" in object)) return new Response(null, { status: 304, headers });
  return new Response(object.body, { headers });
}
