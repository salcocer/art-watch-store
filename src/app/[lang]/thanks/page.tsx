import type { Metadata } from "next";
import Link from "next/link";
import { ClearCart } from "@/components/clear-cart";
import { fmt, localePath } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { getStripe } from "@/lib/stripe";

export const metadata: Metadata = { robots: { index: false } };

type Props = { searchParams: Promise<{ session_id?: string }> };

// Stripe sends customers here after paying. It only shows a message: the
// webhook is what confirms an order is paid.
export default async function ThanksPage({ searchParams }: Props) {
  const { lang, t } = await getDict();
  const { session_id } = await searchParams;
  const stripe = getStripe();
  const session = stripe && session_id?.startsWith("cs_") ? await stripe.checkout.sessions.retrieve(session_id).catch(() => null) : null;
  const paid = session?.payment_status === "paid";

  return (
    <section className="center-page">
      {paid && <ClearCart />}
      <p className="product-tag">{t.thanks.kicker}</p>
      <h1>{t.thanks.title}</h1>
      <p>{paid ? fmt(t.thanks.paid, { email: session.customer_details?.email ?? "" }) : t.thanks.unpaid}</p>
      <Link className="btn btn-navy" href={localePath(lang, "/collections/all")}>
        {t.thanks.cta}
      </Link>
    </section>
  );
}
