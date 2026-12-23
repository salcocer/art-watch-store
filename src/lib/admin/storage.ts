import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { getDb } from "@/db";
import { files } from "@/db/schema";

// Uploaded images go to the R2 bucket behind the UPLOADS binding, after the Images
// binding resizes them and saves them as JPEG. Both bindings also work locally
// (`npm run dev` and `npm run preview` keep a local copy in .wrangler/).
// Addresses: src/lib/uploads.ts.

export { isOurUpload } from "@/lib/uploads";

export type Purpose = "product" | "carousel" | "artwork" | "finished" | "sketch" | "banner" | "hero" | "reference" | "blog";

const SIZE: Record<Purpose, { max: number; square?: boolean }> = {
  product: { max: 2000, square: true },
  // The wide first photo of a watch (home slideshow): not cropped square like the other four.
  carousel: { max: 2560 },
  artwork: { max: 2400 },
  finished: { max: 1600 },
  sketch: { max: 1600 },
  banner: { max: 2400 },
  hero: { max: 2560 },
  reference: { max: 1600 },
  blog: { max: 1600 },
};

async function bindings() {
  const { env } = await getCloudflareContext({ async: true });
  if (!env.UPLOADS || !env.IMAGES) throw new Error("The UPLOADS (R2) or IMAGES binding is missing: see wrangler.jsonc.");
  return { uploads: env.UPLOADS, images: env.IMAGES, publicUrl: env.UPLOADS_PUBLIC_URL || process.env.UPLOADS_PUBLIC_URL };
}

export async function saveImage(input: Uint8Array<ArrayBuffer>, purpose: Purpose, createdBy: number | null) {
  const { max, square } = SIZE[purpose];
  const { images } = await bindings();
  const out = await images.input(new Blob([input]).stream())
    .transform(square ? { width: max, height: max, fit: "cover", gravity: "auto", background: "#f9f9f9" } : { width: max, height: max, fit: "scale-down", background: "#f9f9f9" })
    .output({ format: "image/jpeg", quality: 82 });
  const data = new Uint8Array(await out.response().arrayBuffer());
  const info = await images.info(new Blob([data]).stream());
  const size = "width" in info ? { width: info.width, height: info.height } : {};
  return storeFile(data, `${purpose}/${crypto.randomUUID()}.jpg`, "image/jpeg", purpose, createdBy, size.width, size.height);
}

export async function storeFile(data: Uint8Array<ArrayBuffer>, key: string, contentType: string, purpose: string, createdBy: number | null, width?: number, height?: number) {
  const { uploads, publicUrl } = await bindings();
  await uploads.put(key, data, { httpMetadata: { contentType, cacheControl: "public, max-age=31536000, immutable" } });
  const base = (publicUrl || "/files").replace(/\/$/, "");
  const url = `${base}/${key}`;
  const db = await getDb();
  await db.insert(files).values({ url, pathname: key, contentType, size: data.length, width: width ?? null, height: height ?? null, purpose, createdBy });
  return { url, width, height };
}
