import "server-only";
import { NextResponse } from "next/server";
import type { z } from "zod";

/** The visitor's address. Cloudflare sets cf-connecting-ip itself; x-forwarded-for can carry whatever the visitor sent. */
export function clientAddress(headers: Headers): string | null {
  return headers.get("cf-connecting-ip") || headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
}

export function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

/** Parses a JSON body with a zod schema, or returns a 400 response. */
export async function parseBody<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.output<T> } | { response: NextResponse }> {
  const body = await request.json().catch(() => undefined);
  const result = schema.safeParse(body);
  if (!result.success) {
    const message = result.error.issues[0]?.message ?? "Invalid request";
    return { response: jsonError(message, 400) };
  }
  return { data: result.data };
}

export const OFFLINE_MESSAGE = {
  es: "El pago estará disponible muy pronto. Tu carrito queda guardado en este dispositivo.",
  en: "Checkout opens soon. Your cart is saved on this device.",
};
