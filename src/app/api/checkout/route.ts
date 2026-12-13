import { NextResponse } from "next/server";
import { getStoreSettings } from "@/lib/catalog-server";
import { siteUrl } from "@/lib/env";
import { jsonError, OFFLINE_MESSAGE, parseBody } from "@/lib/http";
import { rateLimited, tooManyRequests } from "@/lib/rate-limit";
import { checkoutRequest, type CheckoutResponse } from "@/lib/schemas";
import { createCheckoutSession, getStripe, reserveCart } from "@/lib/stripe";

// Creates a Checkout Session for everything in the cart, holding limited pieces
// while it's open. The browser shows it in the payment form on /checkout.
export async function POST(request: Request) {
  const parsed = await parseBody(request, checkoutRequest);
  if ("response" in parsed) return parsed.response;
  const { items, lang, cartToken } = parsed.data;
  if (await rateLimited(request, "checkout")) return tooManyRequests(lang);

  const stripe = getStripe();
  if (!stripe) return jsonError(OFFLINE_MESSAGE[lang], 503);

  const reserved = await reserveCart(items, cartToken);
  if (!reserved.ok) {
    return jsonError(lang === "es" ? "Algo de tu carrito ya no está disponible." : "Something in your cart is no longer available.", 409);
  }

  try {
    const session = await createCheckoutSession(stripe, { reserved, cartToken, lang, baseUrl: siteUrl(request), store: await getStoreSettings() });
    // A newer checkout from this cart replaced this one; the browser ignores it.
    if (!session) return jsonError("Superseded", 409);
    return NextResponse.json({ clientSecret: session.client_secret! } satisfies CheckoutResponse);
  } catch (error) {
    console.error("checkout session failed", error);
    return jsonError(lang === "es" ? "No hemos podido abrir el pago. Inténtalo de nuevo." : "We couldn't start checkout. Please try again.", 500);
  }
}
