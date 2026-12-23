import "server-only";
import { NETWORKS } from "@/lib/social";

// Connecting an account: /api/admin/social/connect/<network> sends the person to the
// network, which sends them back to /api/admin/social/callback/<network>.

export const STATE_COOKIE = "nanudi_social_state";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://nanudi.es").replace(/\/$/, "");

/** The address registered with the network: it must match to the letter. */
export const callbackUrl = (network: string) => `${SITE}/api/admin/social/callback/${network}`;

export const accountsPage = (query: Record<string, string> = {}) => `${SITE}/admin/social/accounts?${new URLSearchParams(query)}`;

export const asNetwork = (value: string) => NETWORKS.find((n) => n.key === value)?.key ?? null;
