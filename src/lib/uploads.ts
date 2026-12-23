// Addresses of photos uploaded in the admin panel (stored in R2 by src/lib/admin/storage.ts).
// Shared by server and browser code, so nothing here touches Cloudflare.
//
// A file's key is "<purpose>/<id>.jpg". It's reachable at two addresses:
// - /files/<key>: served by the app itself (src/app/files), everywhere.
// - https://files.nanudi.es/<key>: the bucket's public domain, when UPLOADS_PUBLIC_URL
//   is set (production). Faster, and next/image can optimise it (next.config.ts).

export const UPLOADS_HOST = "files.nanudi.es";

const KEY = /^[a-z]+\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|mp4)$/;

export const isUploadKey = (key: string) => KEY.test(key);

/** The storage key behind one of our upload URLs, or null for anything else. */
export function uploadKey(url: string): string | null {
  let key: string | undefined;
  if (url.startsWith("/files/")) key = url.slice("/files/".length);
  else {
    try {
      const u = new URL(url);
      if (u.protocol === "https:" && u.hostname === UPLOADS_HOST && !u.search && !u.hash) key = u.pathname.slice(1);
    } catch {}
  }
  return key && isUploadKey(key) ? key : null;
}

/** Only accept URLs of files uploaded through the panel (and the old local public/uploads/). */
export function isOurUpload(url: string) {
  if (url.startsWith("/uploads/") && !url.includes("..")) return /^\/uploads\/[A-Za-z0-9/_.-]+$/.test(url);
  return uploadKey(url) !== null;
}

/** The same upload at the site's own address, for code that needs it same-origin (canvas). */
export function sameOriginUpload(url: string) {
  const key = uploadKey(url);
  return key ? `/files/${key}` : url;
}

/** Served by the app's /files route, which next/image on Cloudflare can't optimise. */
export const servedByApp = (src: string) => src.startsWith("/files/");
