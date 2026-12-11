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
