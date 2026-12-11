import { NextResponse } from "next/server";
import { siteUrl } from "@/lib/env";
import { jsonError, OFFLINE_MESSAGE, parseBody } from "@/lib/http";
import { checkoutRequest, type CheckoutResponse } from "@/lib/schemas";
import { createCheckoutSession, getStripe, priceCart } from "@/lib/stripe";

// Starts Stripe Checkout for everything in the cart.
export async function POST(request: Request) {
  const parsed = await parseBody(request, checkoutRequest);
  if ("response" in parsed) return parsed.response;

  const cart = priceCart(parsed.data.items);
  if ("missing" in cart) return jsonError("Something in your cart is no longer available.", 409);

  const stripe = getStripe();
  if (!stripe) return jsonError(OFFLINE_MESSAGE, 503);

  try {
    const session = await createCheckoutSession(stripe, { ...cart, baseUrl: siteUrl(request) });
    return NextResponse.json({ url: session.url! } satisfies CheckoutResponse);
  } catch (error) {
    console.error("checkout session failed", error);
    return jsonError("We couldn't start checkout. Please try again.", 500);
  }
}
