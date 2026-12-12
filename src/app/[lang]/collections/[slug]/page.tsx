import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Mosaic } from "@/components/blocks";
import { OpenCart } from "@/components/clear-cart";
import { CollectionToolbar, type FilterGroup } from "@/components/collection-toolbar";
import { Media } from "@/components/media";
import { ProductGrid } from "@/components/product-card";
import { localePath } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { isSoldOut, type Product } from "@/lib/catalog";
import { getCatalog } from "@/lib/catalog-server";
import { mosaicTiles } from "@/lib/mosaic";

const PER_PAGE = 20;
type Params = Record<string, string | undefined>;
type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Params> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ lang }, catalog] = await Promise.all([getDict(), getCatalog()]);
  const c = catalog.collection((await params).slug);
  return c ? { title: c.title[lang], description: c.description[lang] } : {};
}

const PRICE: Record<string, (p: Product) => boolean> = {
  under100: (p) => p.price < 100,
  "100to150": (p) => p.price >= 100 && p.price <= 150,
  over150: (p) => p.price > 150,
};

export default async function CollectionPage({ params, searchParams }: Props) {
  const [{ lang, t }, catalog] = await Promise.all([getDict(), getCatalog()]);
  const collection = catalog.collection((await params).slug);
  if (!collection) notFound();
  const q = await searchParams;
  const f = t.ui.filters;
  const list = (key: string) => q[key]?.split(",").filter(Boolean) ?? [];

  const base = catalog.productsIn(collection);
  const watches = base.some((p) => p.kind === "watch");
  let products = base.filter((p) => {
    const themes = list("theme");
    const types = list("type");
    const prices = list("price");
    const stock = list("stock");
    return (
      (!themes.length || themes.includes(p.theme ?? "")) &&
      (!types.length || types.includes(p.tag ?? "")) &&
      (!prices.length || prices.some((r) => PRICE[r]?.(p))) &&
      (!stock.length || stock.includes(isSoldOut(p) ? "out" : "in"))
    );
  });

  const order = (p: Product) => catalog.products.indexOf(p);
  switch (q.sort) {
    case "priceAsc":
      products = [...products].sort((a, b) => a.price - b.price);
      break;
    case "priceDesc":
      products = [...products].sort((a, b) => b.price - a.price);
      break;
    case "az":
      products = [...products].sort((a, b) => a.name.localeCompare(b.name, lang));
      break;
    case "newest":
      products = [...products].sort((a, b) => Number(Boolean(b.badges?.includes("new"))) - Number(Boolean(a.badges?.includes("new"))) || order(a) - order(b));
      break;
  }

  const pages = Math.max(1, Math.ceil(products.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(q.page) || 1));
  const shown = products.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const groups: FilterGroup[] = [];
  const presentThemes = catalog.themes.filter((th) => base.some((p) => p.theme === th));
  if (watches && presentThemes.length > 1) {
    groups.push({ key: "theme", label: f.theme, options: presentThemes.map((th) => ({ value: th, label: catalog.collection(th)!.title[lang] })) });
  }
  if (watches && !["unique-pieces", "limited-edition"].includes(collection.slug)) {
    groups.push({ key: "type", label: f.type, options: [{ value: "unique", label: t.ui.tags.unique }, { value: "limited", label: t.ui.tags.limited }] });
  }
  groups.push({ key: "stock", label: f.availability, options: [{ value: "in", label: f.inStock }, { value: "out", label: f.soldOut }] });
  if (watches) {
    groups.push({ key: "price", label: f.price, options: Object.entries(f.priceRanges).map(([value, label]) => ({ value, label })) });
  }

  const pageHref = (n: number) => {
    const next = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => Boolean(e[1])));
    if (n > 1) next.set("page", String(n));
    else next.delete("page");
    const qs = next.toString();
    return `${localePath(lang, `/collections/${collection.slug}`)}${qs ? `?${qs}` : ""}`;
  };

  return (
    <>
      {q.cart === "open" && <OpenCart />}
      <section className="col-banner">
        <Media slot="collectionBanner" src={collection.banner} art={collection.art} alt="" id={`banner-${collection.slug}`} fill priority />
        <div className="col-banner-copy">
          <h1>{collection.title[lang]}</h1>
          <p>{collection.description[lang]}</p>
        </div>
      </section>

      <div className="page-pad">
        <CollectionToolbar groups={groups} count={products.length} />
        {shown.length ? <ProductGrid products={shown} /> : <p className="empty-note">{t.collection.empty}</p>}
        {pages > 1 && (
          <nav className="pager" aria-label="Pagination">
            {page > 1 && (
              <Link href={pageHref(page - 1)} aria-label={t.collection.prev}>
                ‹
              </Link>
            )}
            {Array.from({ length: pages }, (_, i) => (
              <Link key={i} href={pageHref(i + 1)} aria-current={i + 1 === page ? "page" : undefined}>
                {i + 1}
              </Link>
            ))}
            {page < pages && (
              <Link href={pageHref(page + 1)} aria-label={t.collection.next}>
                ›
              </Link>
            )}
          </nav>
        )}
      </div>

      <div className="section-gap">
        <Mosaic tiles={mosaicTiles(catalog, t, lang)} />
      </div>
    </>
  );
}
