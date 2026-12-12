import type { Metadata } from "next";
import Link from "next/link";
import type Stripe from "stripe";
import { ClearCart } from "@/components/clear-cart";
import { Confetti } from "@/components/confetti";
import { ProductThumb } from "@/components/product-thumb";
import { fmt, localePath } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { getCatalog } from "@/lib/catalog-server";
import { getStripe } from "@/lib/stripe";

export const metadata: Metadata = { robots: { index: false } };

type Props = { searchParams: Promise<{ session_id?: string }> };

// Stripe sends customers here after paying. It shows what they bought; the
// webhook is what confirms an order is paid.
export default async function ThanksPage({ searchParams }: Props) {
  const [{ lang, t }, catalog] = await Promise.all([getDict(), getCatalog()]);
  const { session_id } = await searchParams;
  const stripe = getStripe();
  const session = stripe && session_id?.startsWith("cs_") ? await stripe.checkout.sessions.retrieve(session_id).catch(() => null) : null;
  const paid = session?.payment_status === "paid";
  const lines =
    paid && stripe
      ? await stripe.checkout.sessions
          .listLineItems(session.id, { limit: 50, expand: ["data.price.product"] })
          .then((r) => r.data)
          .catch(() => [])
      : [];

  // Amounts in the currency the customer paid in (Adaptive Pricing can change it).
  const price = (cents: number) =>
    new Intl.NumberFormat(lang === "es" ? "es-ES" : "en-IE", { style: "currency", currency: session?.currency ?? "eur" }).format(cents / 100);
  const items = paid
    ? lines.map((line) => {
        const product = line.price?.product as Stripe.Product | undefined;
        return { line, product: product?.metadata.slug ? catalog.find(product.metadata.slug) : undefined };
      })
    : [];
  const hero = (items.find((i) => i.product?.kind === "watch") ?? items[0])?.product;

  return (
    <section className="center-page thanks">
      {paid && <ClearCart />}
      {paid && <Confetti id={session.id} />}
      {hero && (
        <div className="thanks-watch">
          <ProductThumb product={hero} id="thanks-hero" sizes="280px" alt={hero.name} priority />
        </div>
      )}
      <p className="product-tag">{t.thanks.kicker}</p>
      <h1>{t.thanks.title}</h1>
      <p>{paid ? fmt(t.thanks.paid, { email: session.customer_details?.email ?? "" }) : t.thanks.unpaid}</p>
      {items.length > 0 && (
        <div className="thanks-order">
          <h2>{t.ui.checkout.summary}</h2>
          <ul>
            {items.map(({ line, product }) => (
              <li key={line.id}>
                <span className="order-thumb">{product && <ProductThumb product={product} id={`thanks-${line.id}`} sizes="64px" />}</span>
                <span>
                  {line.description}
                  {(line.quantity ?? 1) > 1 && <span className="muted"> × {line.quantity}</span>}
                </span>
                <span>{price(line.amount_total)}</span>
              </li>
            ))}
          </ul>
          <dl>
            <div>
              <dt>{t.ui.checkout.total}</dt>
              <dd>{price(session?.amount_total ?? 0)}</dd>
            </div>
          </dl>
        </div>
      )}
      <Link className="btn btn-navy" href={localePath(lang, "/collections/all")}>
        {t.thanks.cta}
      </Link>
    </section>
  );
}
