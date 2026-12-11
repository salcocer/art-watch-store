import type { Metadata } from "next";
import { FaqList } from "@/components/faq-list";
import { STORE } from "@/lib/catalog";

export const metadata: Metadata = { title: "FAQ" };

export default function FaqPage() {
  return (
    <section className="section">
      <div className="wrap narrow">
        <div className="page-head">
          <p className="eyebrow">Help</p>
          <h1>Questions, answered</h1>
          <p className="lede">
            Can&apos;t find what you need? Email <a href={`mailto:${STORE.email}`}>{STORE.email}</a>.
          </p>
        </div>
        <FaqList />
        <div id="shipping" className="policy">
          <h2>Shipping and returns</h2>
          <p>
            We paint every watch to order, which takes {STORE.buildDays} business days, then ship with tracking to
            any country. Editions can be returned unworn within {STORE.returnDays} days of delivery for a full
            refund. Bespoke commissions are made just for you and can&apos;t be returned, but if anything is wrong
            with your watch, we&apos;ll fix or replace it.
          </p>
        </div>
      </div>
    </section>
  );
}
