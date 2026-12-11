import type { Metadata } from "next";
import Link from "next/link";
import { ClearCart } from "@/components/clear-cart";
import { getStripe } from "@/lib/stripe";

export const metadata: Metadata = { title: "Thank you", robots: { index: false } };

type Props = { searchParams: Promise<{ session_id?: string }> };

// Stripe sends customers here after paying. It only shows a message: the
// webhook is what confirms an order is paid.
export default async function ThanksPage({ searchParams }: Props) {
  const { session_id } = await searchParams;
  const stripe = getStripe();
  const session =
    stripe && session_id?.startsWith("cs_") ? await stripe.checkout.sessions.retrieve(session_id).catch(() => null) : null;
  const paid = session?.payment_status === "paid";

  return (
    <section className="section">
      {paid && <ClearCart />}
      <div className="wrap narrow center">
        <p className="eyebrow">{paid ? "Order confirmed" : "Thank you"}</p>
        <h1>{paid ? "Your watch is on the easel" : "Thanks for visiting"}</h1>
        <p className="lede">
          {paid
            ? `We've emailed a receipt to ${session.customer_details?.email ?? "you"}. We'll send tracking as soon as it ships.`
            : "If you just paid, your receipt is on its way to your inbox."}
        </p>
        <Link className="btn" href="/shop">Keep browsing</Link>
      </div>
    </section>
  );
}
