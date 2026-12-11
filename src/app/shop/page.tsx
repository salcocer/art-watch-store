import type { Metadata } from "next";
import Link from "next/link";
import { OpenCart } from "@/components/open-cart";
import { ProductGrid } from "@/components/product-card";
import { COLLECTIONS, findCollection, PRODUCTS } from "@/lib/catalog";

export const metadata: Metadata = { title: "Shop" };

type Props = { searchParams: Promise<{ c?: string; cart?: string }> };

export default async function ShopPage({ searchParams }: Props) {
  const { c, cart } = await searchParams;
  const collection = c ? findCollection(c) : undefined;
  const products = collection ? PRODUCTS.filter((p) => p.collection === collection.slug) : PRODUCTS;

  return (
    <section className="section">
      {cart === "open" && <OpenCart />}
      <div className="wrap">
        <div className="page-head">
          <p className="eyebrow">Shop</p>
          <h1>{collection ? collection.name : "All watches"}</h1>
          <p className="lede">{collection ? collection.blurb : "Every design, painted by hand to order."}</p>
        </div>
        <nav className="chips" aria-label="Collections">
          <Link href="/shop" aria-current={!collection ? "page" : undefined}>All</Link>
          {COLLECTIONS.map((col) => (
            <Link key={col.slug} href={`/shop?c=${col.slug}`} aria-current={collection?.slug === col.slug ? "page" : undefined}>
              {col.name}
            </Link>
          ))}
        </nav>
        <p className="muted small result-count">{products.length} designs</p>
        <ProductGrid products={products} />
      </div>
    </section>
  );
}
