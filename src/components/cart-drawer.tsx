"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { localePath } from "@/i18n/config";
import { cartItems, store, useStore } from "@/lib/cart";
import { money } from "@/lib/catalog";
import type { CheckoutResponse } from "@/lib/schemas";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";
import { ProductThumb } from "./product-thumb";

export function CartDrawer() {
  const { lang, ui } = useI18n();
  const { lines, cartOpen } = useStore();
  const items = cartItems(lines);
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!cartOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && store.closeCart();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [cartOpen]);

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines, lang }),
      });
      const body = (await res.json()) as Partial<CheckoutResponse> & { error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? ui.cart.failed);
      window.location.href = body.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : ui.cart.failed);
      setBusy(false);
    }
  }

  return (
    <div className={`drawer-root${cartOpen ? " is-open" : ""}`} aria-hidden={!cartOpen}>
      <div className="drawer-scrim" onClick={store.closeCart} />
      <aside className="drawer cart-drawer" role="dialog" aria-modal="true" aria-label={ui.cart.title} inert={!cartOpen}>
        <div className="drawer-head">
          <h2>{ui.cart.title}</h2>
          <button className="icon-btn" onClick={store.closeCart} aria-label={ui.nav.close}>
            <Icon name="close" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="cart-empty">
            <h3>{ui.cart.empty}</h3>
            <p>{ui.cart.emptyHint}</p>
            <Link className="btn btn-navy" href={localePath(lang, "/collections/all")} onClick={store.closeCart}>
              {ui.cart.continue}
            </Link>
          </div>
        ) : (
          <>
            <ul className="cart-lines">
              {items.map((item) => (
                <li key={item.slug}>
                  <Link href={localePath(lang, `/products/${item.slug}`)} onClick={store.closeCart} className="cart-thumb">
                    <ProductThumb product={item.product} id={`cart-${item.slug}`} sizes="96px" />
                  </Link>
                  <div className="cart-line-info">
                    <Link href={localePath(lang, `/products/${item.slug}`)} onClick={store.closeCart} className="cart-line-name">
                      {item.product.name}
                    </Link>
                    <p className="cart-line-price">{money(item.product.price, lang)}</p>
                    <div className="cart-line-actions">
                      <div className="qty qty-sm">
                        <button onClick={() => store.setQty(item.slug, item.qty - 1)} aria-label={ui.cart.less}>
                          <Icon name="minus" size={14} />
                        </button>
                        <span>{item.qty}</span>
                        <button
                          onClick={() => store.setQty(item.slug, item.qty + 1)}
                          aria-label={ui.cart.more}
                          disabled={item.qty >= Math.min(10, item.product.stock ?? 10)}
                        >
                          <Icon name="plus" size={14} />
                        </button>
                      </div>
                      <button className="link-btn" onClick={() => store.setQty(item.slug, 0)}>
                        {ui.cart.remove}
                      </button>
                    </div>
                  </div>
                  <p className="cart-line-total">{money(item.total, lang)}</p>
                </li>
              ))}
            </ul>
            <div className="cart-foot">
              <div className="cart-total">
                <span>{ui.cart.subtotal}</span>
                <span>{money(subtotal, lang)}</span>
              </div>
              <p className="muted small">{ui.cart.taxNote}</p>
              {error && <p className="form-error">{error}</p>}
              <button className="btn btn-teal btn-block" onClick={checkout} disabled={busy}>
                <Icon name="bag" size={18} />
                {busy ? ui.cart.opening : ui.cart.checkout}
              </button>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
