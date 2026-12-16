// Settings the Worker reads that wrangler.jsonc doesn't list (secrets, set in
// Cloudflare → Worker → Settings). `npm run cf-typegen`
// regenerates cloudflare-env.d.ts; this file adds these to it.
interface CloudflareEnv {
  CRON_SECRET?: string;
}
