import "server-only";

// Sends form submissions (contact, bespoke, newsletter) to the shop's inbox
// through Resend's API. Without RESEND_API_KEY and CONTACT_TO the forms say
// they're offline and show the email address instead.

export function mailEnabled(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.CONTACT_TO);
}

export async function sendToShop(subject: string, text: string, replyTo?: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM || "Nanudi <onboarding@resend.dev>",
      to: [process.env.CONTACT_TO],
      subject,
      text,
      reply_to: replyTo,
    }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
}

/** Whether email can be sent at all (Resend configured). */
export function mailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

/**
 * Sends an email to anyone (customers, team). Without RESEND_API_KEY it logs
 * the email instead and returns false, so local development works offline.
 */
export async function sendMail(input: { to: string | string[]; subject: string; text: string; html?: string; replyTo?: string }) {
  if (!mailConfigured()) {
    console.info("email not sent (RESEND_API_KEY missing)", { to: input.to, subject: input.subject });
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.CONTACT_FROM || "Nanudi <onboarding@resend.dev>",
      to: Array.isArray(input.to) ? input.to : [input.to],
      subject: input.subject,
      text: input.text,
      html: input.html,
      reply_to: input.replyTo ?? process.env.CONTACT_TO,
    }),
  });
  if (!res.ok) throw new Error(`Resend responded ${res.status}: ${await res.text()}`);
  return true;
}
