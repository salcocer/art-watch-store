import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog-server";
import { getPolicies, getPosts } from "@/lib/content-server";

// Every public page in both languages: Spanish without a prefix, English under /en.
// Built per request from the database, so new products appear as soon as they're published.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  const [catalog, posts, policies] = await Promise.all([getCatalog(), getPosts(), getPolicies()]);
  const entry = (path: string, lastModified?: string): MetadataRoute.Sitemap[number] => {
    const es = `${site}${path || "/"}`;
    const en = `${site}/en${path}`;
    return { url: es, lastModified, alternates: { languages: { es, en } } };
  };
  return [
    entry(""),
    ...catalog.collections.map((c) => entry(`/collections/${c.slug}`)),
    ...catalog.products.map((p) => entry(`/products/${p.slug}`)),
    ...["about", "bespoke", "contact", "faq"].map((slug) => entry(`/pages/${slug}`)),
    entry("/blog"),
    ...posts.map((p) => entry(`/blog/${p.slug}`, p.date)),
    ...policies.map((p) => entry(`/policies/${p.slug}`)),
  ];
}
