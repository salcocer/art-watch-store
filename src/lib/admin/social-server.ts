import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { uploadKey } from "@/lib/uploads";

/** Where the networks download the files from, when an upload's address is relative. */
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://nanudi.es";

/** Frees the storage of files nothing points to any more. */
export async function deleteUploads(urls: string[]) {
  const keys = urls.map(uploadKey).filter((k): k is string => Boolean(k));
  if (!keys.length) return;
  const { env } = await getCloudflareContext({ async: true });
  await env.UPLOADS.delete(keys);
}
