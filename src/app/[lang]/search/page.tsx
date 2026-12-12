import type { Metadata } from "next";
import { SectionHead } from "@/components/blocks";
import { ProductGrid } from "@/components/product-card";
import { fmt } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { getCatalog } from "@/lib/catalog-server";
import { searchProducts } from "@/lib/search";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getDict();
  return { title: t.search.metaTitle, robots: { index: false } };
}

type Props = { searchParams: Promise<{ q?: string }> };

export default async function SearchPage({ searchParams }: Props) {
  const [{ lang, t }, catalog] = await Promise.all([getDict(), getCatalog()]);
  const q = (await searchParams).q?.trim() ?? "";
  const results = q ? searchProducts(catalog, q, lang) : [];
  return (
    <div className="page-pad page-top">
      <SectionHead as="h1" title={t.search.title} sub={q ? fmt(t.search.results, { n: results.length, q }) : t.search.empty} />
      {results.length > 0 && <ProductGrid products={results} />}
    </div>
  );
}
