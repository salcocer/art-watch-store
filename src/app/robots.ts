import type { MetadataRoute } from "next";

// Search engines may crawl the shop, but not the admin panel, the API or
// per-visitor pages (checkout, thank-you, a customer's private bespoke page).
export default function robots(): MetadataRoute.Robots {
  const site = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/", "/checkout", "/thanks", "/bespoke/", "/en/checkout", "/en/thanks", "/en/bespoke/"],
    },
    sitemap: `${site}/sitemap.xml`,
  };
}
