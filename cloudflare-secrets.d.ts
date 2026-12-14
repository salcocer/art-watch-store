// Settings the Worker reads that wrangler.jsonc doesn't list (they're secrets or
// optional variables, set in Cloudflare → Worker → Settings). `npm run cf-typegen`
// regenerates cloudflare-env.d.ts; this file adds these to it.
interface CloudflareEnv {
  CRON_SECRET?: string;
  /** Public address of the uploads bucket, e.g. https://files.nanudi.com. Unset: served at /files/… by the app. */
  UPLOADS_PUBLIC_URL?: string;
}
