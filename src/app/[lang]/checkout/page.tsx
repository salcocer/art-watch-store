import type { Metadata } from "next";
import { CheckoutView } from "@/components/checkout-view";
import { getDict } from "@/i18n/get";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.ui.checkout.title, robots: { index: false } };
}

// The payment form for the cart. Stripe sends shoppers on to /thanks after paying.
export default function CheckoutPage() {
  return <CheckoutView />;
}
