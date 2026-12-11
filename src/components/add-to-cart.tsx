"use client";

import { useState } from "react";
import { cart } from "@/lib/cart";
import { money, type Product } from "@/lib/catalog";
import { WatchArt } from "./watch-art";

// The product page's gallery and buy box. Picking a case also switches the picture.
export function ProductBuy({ product }: { product: Product }) {
  const [optionId, setOptionId] = useState(product.options[0]!.id);
  const [qty, setQty] = useState(1);
  const option = product.options.find((o) => o.id === optionId)!;

  return (
    <div className="pdp">
      <div className="pdp-gallery">
        <div className="pdp-main">
          <WatchArt art={product.art} finish={option.case} id={`pdp-${product.slug}`} label={`${product.name}, ${option.label}`} />
        </div>
        {product.options.length > 1 && (
          <div className="pdp-thumbs">
            {product.options.map((o) => (
              <button key={o.id} onClick={() => setOptionId(o.id)} aria-pressed={o.id === optionId} aria-label={o.label}>
                <WatchArt art={product.art} finish={o.case} id={`thumb-${product.slug}-${o.id}`} label="" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="pdp-info">
        {product.badge && <p className="eyebrow">{product.badge}{product.edition ? ` · ${product.edition} pieces` : ""}</p>}
        <h1>{product.name}</h1>
        <p className="pdp-price">
          {money(option.price)}
          {product.compareAt && product.compareAt > option.price && <s className="muted">{money(product.compareAt)}</s>}
        </p>
        <p className="lede">{product.blurb}</p>

        <fieldset className="options">
          <legend>Case and strap</legend>
          {product.options.map((o) => (
            <label key={o.id} className={o.id === optionId ? "is-selected" : undefined}>
              <input type="radio" name="option" value={o.id} checked={o.id === optionId} onChange={() => setOptionId(o.id)} />
              <span className={`swatch swatch-${o.case}`} aria-hidden="true" />
              <span>{o.label}</span>
              <span className="muted">{money(o.price)}</span>
            </label>
          ))}
        </fieldset>

        <div className="buy-row">
          <div className="qty qty-lg">
            <button onClick={() => setQty(Math.max(1, qty - 1))} aria-label="One less">−</button>
            <span>{qty}</span>
            <button onClick={() => setQty(Math.min(10, qty + 1))} aria-label="One more">+</button>
          </div>
          <button className="btn btn-grow" onClick={() => cart.add(product.slug, option.id, qty)}>
            Add to cart · {money(option.price * qty)}
          </button>
        </div>
        {product.kind === "bespoke" && <p className="muted small">You&apos;ll describe your idea at checkout. We email a sketch before we paint.</p>}

        <ul className="trust">
          <li>Painted by hand, signed on the caseback</li>
          <li>Tested for 24 hours before it ships</li>
          <li>Arrives in a gift box</li>
        </ul>

        <div className="faq faq-tight">
          <details open>
            <summary>About this piece</summary>
            <p>{product.description}</p>
          </details>
          <details>
            <summary>The watch</summary>
            <p>Japanese quartz movement, sapphire-coated mineral glass, 3 ATM splash resistance. Strap swaps with any 20 mm quick-release band.</p>
          </details>
          <details>
            <summary>Shipping and returns</summary>
            <p>Painted to order, then shipped with tracking. See the FAQ for times and our returns policy.</p>
          </details>
        </div>
      </div>
    </div>
  );
}
