import "server-only";
import type { Connector } from "./networks";

// Connecting an account: /api/admin/social/connect/<network> sends the person to the
// network, which sends them back to /api/admin/social/callback/<network>. Instagram
// has two ways in: through Facebook (instagram) or on Instagram itself (instagram-login).

export const STATE_COOKIE = "nanudi_social_state";

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || "https://nanudi.es").replace(/\/$/, "");

/** The address registered with the network: it must match to the letter. */
export const callbackUrl = (network: string) => `${SITE}/api/admin/social/callback/${network}`;

export const accountsPage = (query: Record<string, string> = {}) => `${SITE}/admin/social/accounts?${new URLSearchParams(query)}`;

export const CONNECTORS: { key: Connector; label: string }[] = [
  { key: "instagram-login", label: "Instagram" },
  { key: "instagram", label: "Instagram con Facebook" },
  { key: "tiktok", label: "TikTok" },
  { key: "facebook", label: "Facebook" },
];

export const asConnector = (value: string) => CONNECTORS.find((c) => c.key === value)?.key ?? null;
export const connectorLabel = (key: Connector) => CONNECTORS.find((c) => c.key === key)?.label ?? key;
