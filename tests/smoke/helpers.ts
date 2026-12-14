// Shared by the smoke tests. They talk to a running site over HTTP, so they work
// the same against `next start`, a Cloudflare preview or a deploy (TEST_URL).

export { stripeMode } from "../stripe-mode";

const base = process.env.TEST_URL;
if (!base) throw new Error("TEST_URL is not set: run the smoke tests with `npm run test:smoke`.");
export const BASE = base.replace(/\/$/, "");

/** Fetches a path on the site without following redirects. */
export function get(path: string, init: RequestInit = {}) {
  return fetch(new URL(path, BASE), { redirect: "manual", ...init });
}

/**
 * POSTs JSON from a made-up visitor address, so rate limits don't carry over between
 * tests. Sent in both headers the app may read it from (Vercel, Cloudflare).
 */
export function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  const address = headers["x-forwarded-for"] ?? visitor();
  return fetch(new URL(path, BASE), {
    method: "POST",
    redirect: "manual",
    headers: { "content-type": "application/json", "x-forwarded-for": address, "cf-connecting-ip": address, ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

export function visitor() {
  const n = () => Math.floor(Math.random() * 254) + 1;
  return `198.51.${n()}.${n()}`;
}

/** Same site, any host: absolute links in the pages use NEXT_PUBLIC_SITE_URL. */
export function onSite(href: string) {
  const url = new URL(href, BASE);
  return `${url.pathname}${url.search}`;
}

/** Every page URL in the sitemap (both languages), as paths on the site under test. */
export async function sitemapPaths() {
  const xml = await (await get("/sitemap.xml")).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g), ...xml.matchAll(/hreflang="[a-z]+" href="([^"]+)"/g)].map((m) => onSite(m[1]!));
  return [...new Set(urls)];
}
