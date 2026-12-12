"use client";

import { CheckoutForm, CheckoutFormProvider, useCheckoutForm } from "@stripe/react-stripe-js/checkout";
import { loadStripe, type Stripe } from "@stripe/stripe-js";
import Link from "next/link";
import { useEffect, useState } from "react";
import { localePath, type Locale } from "@/i18n/config";
import { cartToken, useStore } from "@/lib/cart";
import type { CartLine, CheckoutResponse } from "@/lib/schemas";
import { useCatalog } from "./catalog-provider";
import { track } from "@/lib/track";
import { useI18n } from "./i18n-provider";
import { ProductThumb } from "./product-thumb";

const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;

// loadStripe fetches Stripe.js from js.stripe.com (never bundled), once per language.
const stripeByLang: Partial<Record<Locale, Promise<Stripe | null>>> = {};
function stripeFor(lang: Locale) {
  return (stripeByLang[lang] ??= loadStripe(PUBLISHABLE_KEY!, { locale: lang }));
}

// The form wears the store's look. Colors match --teal, --ink and --red in globals.css.
const FORM_OPTIONS = {
  appearance: {
    theme: "stripe" as const,
    labels: "auto" as const,
    inputs: "spaced" as const,
    variables: {
      colorPrimary: "#40bec1",
      colorBackground: "#ffffff",
      colorText: "#081820",
      colorDanger: "#e02b20",
      fontFamily: "Montserrat, system-ui, sans-serif",
      fontSizeBase: "16px",
      borderRadius: "5px",
    },
  },
  fonts: [{ cssSrc: "https://fonts.googleapis.com/css2?family=Montserrat:wght@400;500;600;700&display=swap" }],
};

async function createSession(lines: CartLine[], lang: Locale, fallback: string) {
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: lines, lang, cartToken: cartToken() }),
  });
  const body = (await res.json().catch(() => ({}))) as Partial<CheckoutResponse> & { error?: string };
  if (!res.ok || !body.clientSecret) throw new Error(body.error ?? fallback);
  return body.clientSecret;
}

/** Checkout page: Stripe's payment form beside the order summary. */
export function CheckoutView() {
  const { lang, ui } = useI18n();
  const catalog = useCatalog();
  // Lines for products no longer in the catalog are left out.
  const lines = useStore().lines.filter((l) => catalog.find(l.slug));
  const { ready } = useStore();
  // A session is made for one exact cart; editing the cart makes a new one.
  const cartKey = JSON.stringify(lines);
  const [session, setSession] = useState<{ cartKey: string; secret?: string; error?: string }>();

  useEffect(() => {
    if (!PUBLISHABLE_KEY || !ready || lines.length === 0) return;
    let current = true;
    createSession(lines, lang, ui.cart.failed).then(
      (secret) => {
        if (!current) return;
        setSession({ cartKey, secret });
        track("checkout_start");
      },
      (e: Error) => current && setSession({ cartKey, error: e.message }),
    );
    return () => {
      current = false;
    };
    // lines is captured through cartKey.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, ready, lang, ui.cart.failed]);

  const back = (
    <Link className="btn btn-navy" href={localePath(lang, "/collections/all?cart=open")}>
      {ui.checkout.back}
    </Link>
  );

  if (!PUBLISHABLE_KEY) return <Message text={ui.checkout.offline} action={back} />;
  if (ready && lines.length === 0) {
    return (
      <Message
        text={ui.cart.empty}
        action={
          <Link className="btn btn-navy" href={localePath(lang, "/collections/all")}>
            {ui.cart.continue}
          </Link>
        }
      />
    );
  }
  const live = session?.cartKey === cartKey ? session : undefined;
  if (live?.error) return <Message text={live.error} action={back} />;
  if (!live?.secret) return <Message text={ui.checkout.loading} />;

  return (
    <section className="checkout">
      <h1>{ui.checkout.title}</h1>
      <CheckoutFormProvider key={live.secret} stripe={stripeFor(lang)} options={{ clientSecret: live.secret, ...FORM_OPTIONS }}>
        <div className="checkout-grid">
          <PaymentForm />
          <OrderSummary />
        </div>
      </CheckoutFormProvider>
      <p className="checkout-back">
        <Link href={localePath(lang, "/collections/all?cart=open")}>← {ui.checkout.back}</Link>
      </p>
    </section>
  );
}

function PaymentForm() {
  const { ui } = useI18n();
  const result = useCheckoutForm();
  const [error, setError] = useState("");

  return (
    <div className="checkout-form">
      <CheckoutForm
        options={{ layout: "expanded" }}
        onConfirm={async (event) => {
          if (result.type !== "success") return;
          setError("");
          // The form shows payment errors itself; this catches anything that stops it.
          // On success Stripe redirects to the session's return_url (/thanks).
          try {
            await result.checkout.confirm({ formConfirmEvent: event });
          } catch {
            setError(ui.cart.failed);
          }
        }}
      />
      {result.type === "error" && <p className="form-error">{result.error.message}</p>}
      {error && <p className="form-error">{error}</p>}
    </div>
  );
}

// Amounts come from the Checkout Session, so they include the shipping and VAT
// Stripe worked out for the address entered, in the shopper's currency.
function OrderSummary() {
  const { ui } = useI18n();
  const catalog = useCatalog();
  const result = useCheckoutForm();
  if (result.type !== "success") return <aside className="checkout-summary" aria-busy="true" />;
  const { lineItems, total } = result.checkout;
  // Line items carry the catalog name, which is unique, so it finds the product and its photo.
  const items = lineItems.map((item) => ({ item, product: catalog.products.find((p) => p.name === item.name) }));
  const hero = (items.find((i) => i.product?.kind === "watch") ?? items[0])?.product;

  return (
    <aside className="checkout-summary">
      {hero && (
        <div className="checkout-hero">
          <ProductThumb product={hero} id="checkout-hero" sizes="(max-width: 990px) 200px, 312px" alt={hero.name} priority />
        </div>
      )}
      <h2>{ui.checkout.summary}</h2>
      <ul>
        {items.map(({ item, product }) => (
          <li key={item.id}>
            <span className="order-thumb">{product && <ProductThumb product={product} id={`checkout-${item.id}`} sizes="56px" />}</span>
            <span>
              {item.name}
              {item.quantity > 1 && <span className="muted"> × {item.quantity}</span>}
            </span>
            <span>{item.total.amount}</span>
          </li>
        ))}
      </ul>
      <dl>
        <div>
          <dt>{ui.checkout.shipping}</dt>
          <dd>{total.shippingRate.minorUnitsAmount === 0 ? ui.checkout.free : total.shippingRate.amount}</dd>
        </div>
        {total.discount.minorUnitsAmount > 0 && (
          <div>
            <dt>{ui.checkout.discount}</dt>
            <dd>−{total.discount.amount}</dd>
          </div>
        )}
        <div className="checkout-total">
          <dt>{ui.checkout.total}</dt>
          <dd>{total.total.amount}</dd>
        </div>
      </dl>
      {total.taxInclusive.minorUnitsAmount > 0 && (
        <p className="muted small">
          {ui.checkout.vat}: {total.taxInclusive.amount}
        </p>
      )}
    </aside>
  );
}

function Message({ text, action }: { text: string; action?: React.ReactNode }) {
  const { ui } = useI18n();
  return (
    <section className="center-page">
      <h1>{ui.checkout.title}</h1>
      <p>{text}</p>
      {action}
    </section>
  );
}
