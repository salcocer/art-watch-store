import { z } from "zod";

// What the browser sends to the API: ids and text only. Prices come from the
// catalog on the server.
export const cartLine = z.object({
  slug: z.string().min(1).max(80),
  qty: z.number().int().min(1).max(10),
});

export const checkoutRequest = z.object({
  items: z.array(cartLine).min(1, "Empty cart").max(30),
  lang: z.enum(["es", "en"]).default("es"),
  /** Random id of this browser's cart, so a new checkout releases the cart's earlier holds. */
  cartToken: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
});

export const contactRequest = z.object({
  kind: z.enum(["contact", "bespoke"]),
  name: z.string().trim().min(1).max(120),
  email: z.email().max(200),
  phone: z.string().trim().max(40).optional(),
  baseModel: z.string().trim().max(120).optional(),
  message: z.string().trim().min(1).max(4000),
  optIn: z.boolean().default(false),
  lang: z.enum(["es", "en"]).default("es"),
  /** Hidden field people never see; bots fill it in. */
  website: z.string().max(200).optional(),
});

export const newsletterRequest = z.object({
  email: z.email().max(200),
  lang: z.enum(["es", "en"]).default("es"),
  source: z.string().max(40).optional(),
});

export type CartLine = z.infer<typeof cartLine>;
export type CheckoutResponse = { clientSecret: string };
