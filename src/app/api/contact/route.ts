import { NextResponse } from "next/server";
import { getDb } from "@/db";
import { messages, subscribers } from "@/db/schema";
import { notify } from "@/lib/admin/notify";
import { createCommission } from "@/lib/commissions";
import { parseBody } from "@/lib/http";
import { sendToShop } from "@/lib/mail";
import { rateLimited, tooManyRequests } from "@/lib/rate-limit";
import { contactRequest } from "@/lib/schemas";

// The contact and bespoke forms. Saves the message (Admin → Mensajes, or
// Encargos for bespoke requests) and also emails the shop when email is set up.
export async function POST(request: Request) {
  const parsed = await parseBody(request, contactRequest);
  if ("response" in parsed) return parsed.response;
  const f = parsed.data;
  if (await rateLimited(request, "contact")) return tooManyRequests(f.lang);
  const db = await getDb();

  // Bots fill the hidden field: accept quietly, keep it out of the inbox.
  if (f.website) {
    await db.insert(messages).values({ name: f.name, email: f.email, phone: f.phone ?? null, body: f.message, locale: f.lang, spam: true, status: "closed" });
    return NextResponse.json({ ok: true });
  }

  if (f.optIn) await db.insert(subscribers).values({ email: f.email.toLowerCase(), locale: f.lang, source: f.kind }).onConflictDoNothing();

  if (f.kind === "bespoke") {
    await createCommission({ name: f.name, email: f.email, phone: f.phone, baseModel: f.baseModel, brief: f.message, locale: f.lang });
  } else {
    const [m] = await db.insert(messages).values({ name: f.name, email: f.email, phone: f.phone ?? null, body: f.message, locale: f.lang }).returning();
    await notify("message", `Mensaje de ${f.name}`, f.message.slice(0, 300), `/admin/inbox/${m!.id}`);
  }

  // Also by email to the shop's inbox (replying answers the customer).
  const subject = f.kind === "bespoke" ? `Encargo a medida: ${f.name}` : `Contacto: ${f.name}`;
  const text = [`Nombre: ${f.name}`, `Email: ${f.email}`, f.phone && `Teléfono: ${f.phone}`, f.baseModel && `Reloj base: ${f.baseModel}`, "", f.message]
    .filter((line) => line !== undefined)
    .join("\n");
  await sendToShop(subject, text, f.email).catch((error) => console.error("contact email failed", error));
  return NextResponse.json({ ok: true });
}
