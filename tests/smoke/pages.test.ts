import { describe, expect, it } from "vitest";
import { get, onSite, sitemapPaths } from "./helpers";

// Every public page answers, in both languages, with the headers and files that
// search engines and link previews need.

describe("pages", () => {
  it("serves the home page in Spanish and English", async () => {
    const es = await get("/");
    expect(es.status).toBe(200);
    expect(await es.text()).toMatch(/<html lang="es"/);
    const en = await get("/en");
    expect(en.status).toBe(200);
    expect(await en.text()).toMatch(/<html lang="en"/);
  });

  it("answers every page in the sitemap", async () => {
    const paths = await sitemapPaths();
    expect(paths.length).toBeGreaterThan(30);
    const failures: string[] = [];
    for (let i = 0; i < paths.length; i += 6) {
      const batch = paths.slice(i, i + 6);
      const statuses = await Promise.all(batch.map(async (p) => [p, (await get(p)).status] as const));
      for (const [p, status] of statuses) if (status !== 200) failures.push(`${p} → ${status}`);
    }
    expect(failures).toEqual([]);
  });

  it("sends /es/... to the address without a prefix", async () => {
    const res = await get("/es/collections/all");
    expect(res.status).toBe(308);
    expect(onSite(res.headers.get("location")!)).toBe("/collections/all");
  });

  it.each(["/no-such-page", "/en/no-such-page", "/products/no-such-watch"])("shows the 404 page for %s", async (path) => {
    expect((await get(path)).status).toBe(404);
  });

  it("forbids framing by other sites", async () => {
    const res = await get("/");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
  });
});

describe("search engines and link previews", () => {
  it("serves robots.txt pointing at the sitemap", async () => {
    const res = await get("/robots.txt");
    expect(res.status).toBe(200);
    const body = await res.text();
    expect(body).toMatch(/Disallow: \/admin/);
    expect(body).toMatch(/Sitemap: https?:\/\/[^\s]+\/sitemap\.xml/);
  });

  it("lists products, collections and the legal pages in the sitemap", async () => {
    const paths = await sitemapPaths();
    expect(paths.some((p) => p.startsWith("/products/"))).toBe(true);
    expect(paths.some((p) => p.startsWith("/collections/"))).toBe(true);
    expect(paths).toContain("/policies/legal-notice");
    expect(paths).toContain("/en/policies/legal-notice");
  });

  it("serves the icons and the share image", async () => {
    const html = await (await get("/")).text();
    const links = {
      icon: html.match(/<link rel="icon" href="([^"]+)"/)?.[1],
      apple: html.match(/<link rel="apple-touch-icon" href="([^"]+)"/)?.[1],
      og: html.match(/<meta property="og:image" content="([^"]+)"/)?.[1],
    };
    for (const [name, href] of Object.entries(links)) {
      expect(href, `${name} link`).toBeTruthy();
      const res = await get(onSite(href!.replaceAll("&amp;", "&")));
      expect(res.status, name).toBe(200);
      expect(res.headers.get("content-type"), name).toMatch(/^image\//);
    }
  });

  it("optimises product photos (next/image)", async () => {
    const html = await (await get("/collections/all")).text();
    // A photo that ships with the site (uploads from other tests may not be reachable locally).
    const src = html.match(/src="(\/_next\/image\?url=%2Fimages%2F[^"]+)"/)?.[1];
    expect(src, "an optimised image on the page").toBeTruthy();
    const res = await get(src!.replaceAll("&amp;", "&"));
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^image\/(webp|avif|jpeg|png)/);
  });
});

describe("admin panel", () => {
  it("sends visitors without a session to the sign-in page", async () => {
    const res = await get("/admin/orders");
    expect([302, 303, 307]).toContain(res.status);
    expect(onSite(res.headers.get("location")!)).toBe("/admin/login");
  });

  it.each(["/admin/login", "/admin/setup"])("keeps %s out of search engines", async (path) => {
    // Before the first account exists, sign-in redirects to setup, and setup back once it does.
    const res = await get(path);
    expect([200, 307]).toContain(res.status);
    expect(res.headers.get("x-robots-tag")).toContain("noindex");
  });
});
