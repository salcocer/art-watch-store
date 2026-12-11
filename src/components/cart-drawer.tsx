"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cart, detailed, useCart } from "@/lib/cart";
import { money, STORE } from "@/lib/catalog";
import type { CheckoutResponse } from "@/lib/schemas";
import { WatchArt } from "./watch-art";

export function CartDrawer() {
  const { lines, open } = useCart();
  const items = detailed(lines);
  const subtotal = items.reduce((sum, i) => sum + i.total, 0);
  const toFree = Math.max(0, STORE.freeShippingOver - subtotal);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && cart.close();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  async function checkout() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: lines }),
      });
      const body = (await res.json()) as Partial<CheckoutResponse> & { error?: string };
      if (!res.ok || !body.url) throw new Error(body.error ?? "Checkout failed. Please try again.");
      window.location.href = body.url;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Checkout failed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div className={`drawer-root${open ? " is-open" : ""}`} aria-hidden={!open}>
      <div className="drawer-scrim" onClick={cart.close} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Your cart" inert={!open}>
        <header className="drawer-head">
          <h2>Your cart</h2>
          <button className="icon-btn" onClick={cart.close} aria-label="Close cart">
            ✕
          </button>
        </header>

        {items.length === 0 ? (
          <div className="drawer-empty">
            <p>Your cart is empty.</p>
            <Link className="btn" href="/shop" onClick={cart.close}>
              Shop the watches
            </Link>
          </div>
        ) : (
          <>
            <div className="ship-meter">
              <p>{toFree > 0 ? <>You&apos;re {money(toFree)} away from free shipping</> : <>Your order ships free</>}</p>
              <div className="ship-meter-bar">
                <span style={{ width: `${Math.min(100, (subtotal / STORE.freeShippingOver) * 100)}%` }} />
              </div>
            </div>
            <ul className="drawer-lines">
              {items.map((item) => (
                <li key={`${item.slug}-${item.optionId}`}>
                  <Link href={`/shop/${item.slug}`} onClick={cart.close} className="drawer-thumb">
                    <WatchArt art={item.product.art} finish={item.option.case} id={`cart-${item.slug}-${item.optionId}`} label={item.product.name} />
                  </Link>
                  <div className="drawer-line-info">
                    <p className="drawer-line-name">{item.product.name}</p>
                    <p className="muted small">{item.option.label}</p>
                    <div className="qty">
                      <button onClick={() => cart.setQty(item.index, item.qty - 1)} aria-label="One less">−</button>
                      <span>{item.qty}</span>
                      <button onClick={() => cart.setQty(item.index, item.qty + 1)} aria-label="One more" disabled={item.qty >= 10}>+</button>
                    </div>
                  </div>
                  <div className="drawer-line-end">
                    <p>{money(item.total)}</p>
                    <button className="link-btn small" onClick={() => cart.setQty(item.index, 0)}>
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <footer className="drawer-foot">
              <div className="drawer-total">
                <span>Subtotal</span>
                <span>{money(subtotal)}</span>
              </div>
              <p className="muted small">Shipping and any discount codes are added at checkout.</p>
              {error && <p className="form-error">{error}</p>}
              <button className="btn btn-block" onClick={checkout} disabled={busy}>
                {busy ? "Opening checkout…" : "Checkout"}
              </button>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
