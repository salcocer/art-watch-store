"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { cart, useCart } from "@/lib/cart";
import { money, STORE } from "@/lib/catalog";

const NAV = [
  { href: "/shop", label: "Shop all" },
  { href: "/collections", label: "Collections" },
  { href: "/bespoke", label: "Bespoke" },
  { href: "/#process", label: "Process" },
  { href: "/faq", label: "FAQ" },
];

export function SiteHeader() {
  const { lines } = useCart();
  const count = lines.reduce((n, l) => n + l.qty, 0);
  const pathname = usePathname();
  const [menu, setMenu] = useState(false);

  return (
    <>
      <div className="announce">
        <div className="announce-track">
          <span>Free worldwide shipping over {money(STORE.freeShippingOver)}</span>
          <span>Every dial painted by hand</span>
          <span>{STORE.returnDays}-day returns on editions</span>
        </div>
      </div>
      <header className="header">
        <div className="wrap header-inner">
          <button className="icon-btn menu-btn" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Menu">
            {menu ? "✕" : "☰"}
          </button>
          <Link href="/" className="logo" onClick={() => setMenu(false)}>
            {STORE.name}
          </Link>
          <nav className={`nav${menu ? " is-open" : ""}`} aria-label="Main">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenu(false)}
                aria-current={pathname === item.href ? "page" : undefined}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <button className="cart-btn" onClick={cart.open} aria-label={`Cart, ${count} items`}>
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8L5 8Z M9 8V6.5a3 3 0 0 1 6 0V8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
            {count > 0 && <span className="cart-count">{count}</span>}
          </button>
        </div>
      </header>
    </>
  );
}
