import { NextResponse } from "next/server";
import { jsonError, parseBody } from "@/lib/http";
import { mailEnabled, sendToShop } from "@/lib/mail";
import { contactRequest } from "@/lib/schemas";

// The contact and bespoke forms. Sends the message to the shop's inbox.
export async function POST(request: Request) {
  const parsed = await parseBody(request, contactRequest);
  if ("response" in parsed) return parsed.response;
  const f = parsed.data;

  if (!mailEnabled()) return jsonError("Forms are offline", 503);

  const subject = f.kind === "bespoke" ? `Encargo a medida: ${f.name}` : `Contacto: ${f.name}`;
  const text = [
    `Nombre: ${f.name}`,
    `Email: ${f.email}`,
    f.phone && `Teléfono: ${f.phone}`,
    f.baseModel && `Reloj base: ${f.baseModel}`,
    `Quiere novedades: ${f.optIn ? "sí" : "no"}`,
    "",
    f.message,
  ]
    .filter((line) => line !== undefined && line !== "")
    .join("\n");

  try {
    await sendToShop(subject, text, f.email);
  } catch (error) {
    console.error("contact email failed", error);
    return jsonError("Send failed", 502);
  }
  return NextResponse.json({ ok: true });
}
