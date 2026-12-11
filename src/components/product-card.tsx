"use client";

import Link from "next/link";
import { cart } from "@/lib/cart";
import { findCollection, money, type Product } from "@/lib/catalog";
import { WatchArt } from "./watch-art";

export function ProductCard({ product }: { product: Product }) {
  const first = product.options[0]!;
  const alt = product.options[1];
  const from = Math.min(...product.options.map((o) => o.price));
  const sale = product.compareAt && product.compareAt > from;
  return (
    <article className="card">
      <div className="card-media">
        <Link href={`/shop/${product.slug}`} className="card-media-link" aria-label={product.name}>
        {sale ? <span className="badge badge-sale">−{Math.round((1 - from / product.compareAt!) * 100)}%</span> : product.badge && <span className="badge">{product.badge}</span>}
        <WatchArt className="card-art" art={product.art} finish={first.case} id={`card-${product.slug}`} label={product.name} />
        {alt && <WatchArt className="card-art card-art-alt" art={product.art} finish={alt.case} id={`card-alt-${product.slug}`} label="" />}
        </Link>
        <button className="card-add" onClick={() => cart.add(product.slug, first.id)}>
          Add to cart
        </button>
      </div>
      <div className="card-body">
        <p className="eyebrow">{findCollection(product.collection)?.name ?? "Bespoke"}</p>
        <h3>
          <Link href={`/shop/${product.slug}`}>{product.name}</Link>
        </h3>
        <p className="card-price">
          {product.options.length > 1 && <span className="muted">From </span>}
          {money(from)}
          {sale && <s className="muted">{money(product.compareAt!)}</s>}
        </p>
      </div>
    </article>
  );
}

export function ProductGrid({ products }: { products: Product[] }) {
  return (
    <div className="grid-products">
      {products.map((p) => (
        <ProductCard key={p.slug} product={p} />
      ))}
    </div>
  );
}
