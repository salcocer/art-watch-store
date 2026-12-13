import "server-only";
import { createHash } from "node:crypto";
import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { rateLimits } from "@/db/schema";
import { jsonError } from "@/lib/http";

// Caps how often one address can use a public endpoint: `limit` requests per
// `windowSeconds`. Counted in the database, so it holds across serverless instances.
// Addresses are stored hashed; the daily job deletes old rows.

const LIMITS = {
  contact: { limit: 5, windowSeconds: 3600 },
  newsletter: { limit: 10, windowSeconds: 3600 },
  checkout: { limit: 20, windowSeconds: 600 },
  track: { limit: 300, windowSeconds: 600 },
} as const;

export type RateLimitScope = keyof typeof LIMITS;

function clientAddress(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

/** True when this request is over the limit for its address. */
export async function rateLimited(request: Request, scope: RateLimitScope) {
  const { limit, windowSeconds } = LIMITS[scope];
  const address = createHash("sha256").update(clientAddress(request)).digest("base64url").slice(0, 22);
  const db = await getDb();
  const expired = sql`${rateLimits.windowStart} < now() - make_interval(secs => ${windowSeconds})`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key: `${scope}:${address}` })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        hits: sql`CASE WHEN ${expired} THEN 1 ELSE ${rateLimits.hits} + 1 END`,
        windowStart: sql`CASE WHEN ${expired} THEN now() ELSE ${rateLimits.windowStart} END`,
      },
    })
    .returning({ hits: rateLimits.hits });
  return (row?.hits ?? 0) > limit;
}

export const tooManyRequests = (lang: "es" | "en" = "es") =>
  jsonError(lang === "es" ? "Demasiados intentos. Espera un poco y vuelve a probar." : "Too many attempts. Please wait a little and try again.", 429);
