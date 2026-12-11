import { z } from "zod";

// What the browser sends to /api/checkout: only ids and quantities.
// Prices come from the catalog on the server.
export const cartLine = z.object({
  slug: z.string().min(1).max(80),
  optionId: z.string().min(1).max(40),
  qty: z.number().int().min(1).max(10),
});

export const checkoutRequest = z.object({
  items: z.array(cartLine).min(1, "Your cart is empty.").max(20),
});

export type CartLine = z.infer<typeof cartLine>;
export type CheckoutResponse = { url: string };
