import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";

// Email goes out through Cloudflare Email Service: the EMAIL binding in
// wrangler.jsonc, sending from an address on a domain onboarded in Email Sending
// (nanudi.com). CONTACT_TO is the shop's inbox (contact and bespoke forms, and
// where customers' replies go); CONTACT_FROM the sender, "Name <address>".
// Both are plain variables in wrangler.jsonc. Without the binding or a sender,
// emails are only logged, so tests and offline development still work.

type Address = string | { email: string; name: string };

/** "Nanudi <hola@nanudi.com>" → { name, email }; a bare address stays a string. */
export function parseAddress(value: string): Address {
  const m = value.match(/^\s*(.+?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>\s*$/);
  return m ? { name: m[1]!.replace(/^"|"$/g, ""), email: m[2]! } : value.trim();
}

async function settings() {
  const env: Partial<CloudflareEnv> = await getCloudflareContext({ async: true }).then((c) => c.env, () => ({}));
  return {
    email: env.EMAIL,
    from: env.CONTACT_FROM || process.env.CONTACT_FROM || "",
    shop: env.CONTACT_TO || process.env.CONTACT_TO || "",
  };
}

/** For Ajustes → Sistema: can email go out, from where, and to which inbox. */
export async function mailStatus() {
  const { email, from, shop } = await settings();
  return { sending: Boolean(email && from), from, shop };
}

/**
 * Sends an email to anyone (customers, team). Returns false, after logging why,
 * when sending isn't set up or Cloudflare refuses it (a domain not onboarded
 * yet, the daily limit): callers then say the email wasn't sent, and nothing
 * else fails because of it.
 */
export async function sendMail(input: { to: string | string[]; subject: string; text: string; html?: string; replyTo?: string }) {
  const { email, from, shop } = await settings();
  if (!email || !from) {
    console.info("email not sent (no EMAIL binding or CONTACT_FROM)", { to: input.to, subject: input.subject });
    return false;
  }
  const replyTo = input.replyTo || shop;
  try {
    await email.send({
      to: input.to,
      from: parseAddress(from),
      subject: input.subject,
      text: input.text,
      ...(input.html ? { html: input.html } : {}),
      ...(replyTo ? { replyTo: parseAddress(replyTo) } : {}),
    });
    return true;
  } catch (error) {
    const code = error instanceof Error && "code" in error ? String(error.code) : "";
    console.error("email not sent", code, error instanceof Error ? error.message : error, { to: input.to, subject: input.subject });
    return false;
  }
}

/** Sends a form submission (contact, bespoke) to the shop's inbox. */
export async function sendToShop(subject: string, text: string, replyTo?: string) {
  const { shop } = await settings();
  if (!shop) {
    console.info("email not sent (no CONTACT_TO)", { subject });
    return false;
  }
  return sendMail({ to: shop, subject, text, replyTo });
}
