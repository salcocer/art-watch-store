"use client";

import Link from "next/link";
import { fmt, localePath } from "@/i18n/config";
import { store } from "@/lib/cart";
import { isSoldOut, money, type Product } from "@/lib/catalog";
import { Icon } from "./icons";
import { useI18n } from "./i18n-provider";
import { ProductThumb } from "./product-thumb";

export function ProductCard({ product, sizes = "(max-width: 760px) 50vw, 20vw" }: { product: Product; sizes?: string }) {
  const { lang, ui } = useI18n();
  const href = localePath(lang, `/products/${product.slug}`);
  const soldOut = isSoldOut(product);
  return (
    <article className="card">
      <div className="card-media">
        <Link href={href} className="card-link" aria-label={product.name}>
          <ProductThumb product={product} id={`card-${product.slug}`} sizes={sizes} />
          <div className="card-alt">
            <ProductThumb product={product} id={`card-alt-${product.slug}`} sizes={sizes} index={1} />
          </div>
        </Link>
        <Badges product={product} />
        {!soldOut && (
          <button className="card-quick" onClick={() => store.add(product.slug)} aria-label={fmt(ui.product.quickAdd, { name: product.name })}>
            <Icon name="bagPlus" size={18} />
          </button>
        )}
      </div>
      <div className="card-body">
        {product.tag && <p className="product-tag">{ui.tags[product.tag]}</p>}
        <h3 className="card-title">
          <Link href={href}>{product.name}</Link>
        </h3>
        <p className="card-price">
          {product.compareAt && <s>{money(product.compareAt, lang)}</s>}
          <span className={product.compareAt ? "sale" : undefined}>{money(product.price, lang)}</span>
        </p>
      </div>
    </article>
  );
}

export function Badges({ product }: { product: Product }) {
  const { ui } = useI18n();
  const list: { text: string; cls: string }[] = [];
  if (isSoldOut(product)) list.push({ text: ui.badges.soldOut, cls: "badge-navy" });
  if (product.tag === "unique") list.push({ text: ui.tags.unique, cls: "badge-teal" });
  if (product.compareAt) list.push({ text: `−${Math.round((1 - product.price / product.compareAt) * 100)}%`, cls: "badge-orange" });
  if (product.badges?.includes("signUp")) list.push({ text: ui.badges.signUp, cls: "badge-ink" });
  if (product.badges?.includes("new")) list.push({ text: ui.badges.new, cls: "badge-cream" });
  if (!list.length) return null;
  return (
    <div className="badges">
      {list.map((b) => (
        <span key={b.text} className={`badge ${b.cls}`}>
          {b.text}
        </span>
      ))}
    </div>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="product-grid">
      {products.map((p) => (
        <ProductCard key={p.slug} product={p} />
      ))}
    </div>
  );
}
