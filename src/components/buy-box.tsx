"use client";

import { useState } from "react";
import { fmt } from "@/i18n/config";
import { store } from "@/lib/cart";
import { isSoldOut, money, type Product } from "@/lib/catalog";
import { Icon, PaymentIcons } from "./icons";
import { useI18n } from "./i18n-provider";
import { ProductThumb } from "./product-thumb";

interface Props {
  product: Product;
  addOns: Product[];
  stockLine: string;
  taxNote: string;
}

/** Title, price, "Complete your set" add-ons, quantity and Add to cart. */
export function BuyBox({ product, addOns, stockLine, taxNote }: Props) {
  const { lang, ui } = useI18n();
  const [qty, setQty] = useState(1);
  const [picked, setPicked] = useState<string[]>([]);
  const soldOut = isSoldOut(product);
  const max = Math.min(10, product.stock ?? 10);

  const add = () => {
    for (const slug of picked) store.add(slug, 1, false);
    store.add(product.slug, qty);
    setPicked([]);
  };

  return (
    <div className="buy-box">
      {product.tag && <p className="product-tag">{ui.tags[product.tag]}</p>}
      <h1 className="pdp-title">{product.name}</h1>
      <p className="pdp-price">
        {product.compareAt && <s>{money(product.compareAt, lang)}</s>}
        {money(product.price, lang)}
      </p>
      <p className="pdp-tax">{taxNote}</p>
      <p className={`pdp-stock${soldOut ? " is-out" : ""}`}>{stockLine}</p>

      {addOns.length > 0 && !soldOut && (
        <div className="addons">
          <p className="addons-title">{ui.product.completeSet}</p>
          <p className="addons-hint">{ui.product.completeSetHint}</p>
          <ul>
            {addOns.map((a) => {
              const on = picked.includes(a.slug);
              return (
                <li key={a.slug}>
                  <div className="addon-thumb">
                    <ProductThumb product={a} id={`addon-${a.slug}`} sizes="48px" />
                  </div>
                  <div className="addon-info">
                    <p className="addon-name">{a.name}</p>
                    <p className="addon-price">
                      {a.compareAt && <s>{money(a.compareAt, lang)}</s>} {money(a.price, lang)}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={on}
                    aria-label={fmt(ui.product.quickAdd, { name: a.name })}
                    className={`toggle${on ? " is-on" : ""}`}
                    onClick={() => setPicked(on ? picked.filter((s) => s !== a.slug) : [...picked, a.slug])}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}

      <div className="buy-row">
        <div className="qty">
          <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label={ui.product.decrease} disabled={soldOut || qty <= 1}>
            <Icon name="minus" size={16} />
          </button>
          <span>{qty}</span>
          <button onClick={() => setQty(Math.min(max, qty + 1))} aria-label={ui.product.increase} disabled={soldOut || qty >= max}>
            <Icon name="plus" size={16} />
          </button>
        </div>
        <button className="btn btn-teal btn-grow" onClick={add} disabled={soldOut}>
          <Icon name="bagPlus" size={18} />
          {soldOut ? ui.product.soldOut : ui.product.addToCart}
        </button>
      </div>
      <div aria-label={ui.product.paymentMethods}>
        <PaymentIcons />
      </div>
    </div>
  );
}
