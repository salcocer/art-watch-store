import { NextResponse } from "next/server";
import { siteUrl } from "@/lib/env";
import { jsonError, OFFLINE_MESSAGE, parseBody } from "@/lib/http";
import { checkoutRequest, type CheckoutResponse } from "@/lib/schemas";
import { createCheckoutSession, getStripe, priceCart } from "@/lib/stripe";

// Starts Stripe Checkout for everything in the cart.
export async function POST(request: Request) {
  const parsed = await parseBody(request, checkoutRequest);
  if ("response" in parsed) return parsed.response;
  const { items: lines, lang } = parsed.data;

  const cart = priceCart(lines, lang);
  if ("unavailable" in cart) {
    return jsonError(lang === "es" ? "Algo de tu carrito ya no está disponible." : "Something in your cart is no longer available.", 409);
  }

  const stripe = getStripe();
  if (!stripe) return jsonError(OFFLINE_MESSAGE[lang], 503);

  try {
    const session = await createCheckoutSession(stripe, { items: cart.items, lang, baseUrl: siteUrl(request) });
    return NextResponse.json({ url: session.url! } satisfies CheckoutResponse);
  } catch (error) {
    console.error("checkout session failed", error);
    return jsonError(lang === "es" ? "No hemos podido abrir el pago. Inténtalo de nuevo." : "We couldn't start checkout. Please try again.", 500);
  }
}
