import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { DB } from "@/db";
import { uploadKey } from "@/lib/uploads";
import { decrypt } from "./crypto";
import { bufferAccount, checkSent, sendPlanned, type Buffer } from "./social";

/** Where Buffer downloads the files from, when an upload's address is relative. */
export const SITE = process.env.NEXT_PUBLIC_SITE_URL || "https://nanudi.es";

/** The connected Buffer account with its key readable, or null. */
export async function connectedBuffer(db: DB): Promise<Buffer | null> {
  const account = await bufferAccount(db);
  return account ? { key: decrypt(account.keyEnc), channels: account.channels } : null;
}

/** Catches up with Buffer: what went out, and what can now be queued. */
export async function syncBuffer(db: DB) {
  const account = await connectedBuffer(db);
  if (!account) return null;
  await checkSent(db, account);
  return sendPlanned(db, account, SITE);
}

/** Frees the storage of files nothing points to any more. */
export async function deleteUploads(urls: string[]) {
  const keys = urls.map(uploadKey).filter((k): k is string => Boolean(k));
  if (!keys.length) return;
  const { env } = await getCloudflareContext({ async: true });
  await env.UPLOADS.delete(keys);
}
