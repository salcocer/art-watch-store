import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductBuy } from "@/components/add-to-cart";
import { ProductGrid } from "@/components/product-card";
import { findCollection, findProduct, PRODUCTS } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = findProduct((await params).slug);
  return product ? { title: product.name, description: product.blurb } : {};
}

export default async function ProductPage({ params }: Props) {
  const product = findProduct((await params).slug);
  if (!product) notFound();
  const collection = findCollection(product.collection);
  const related = PRODUCTS.filter((p) => p.slug !== product.slug && p.kind === "edition")
    .sort((a, b) => Number(b.collection === product.collection) - Number(a.collection === product.collection))
    .slice(0, 4);

  return (
    <>
      <section className="section section-tight">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb">
            <Link href="/shop">Shop</Link>
            {collection && <> / <Link href={`/shop?c=${collection.slug}`}>{collection.name}</Link></>}
            {" "}/ <span>{product.name}</span>
          </nav>
          <ProductBuy product={product} />
        </div>
      </section>
      <section className="section section-alt">
        <div className="wrap">
          <div className="section-head">
            <h2>You might also like</h2>
          </div>
          <ProductGrid products={related} />
        </div>
      </section>
    </>
  );
}
