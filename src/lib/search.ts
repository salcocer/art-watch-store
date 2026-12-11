import type { Locale } from "@/i18n/config";
import { PRODUCTS, themeCollection } from "./catalog";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Products whose name, tagline, description or collection match every word of the query. */
export function searchProducts(query: string, lang: Locale) {
  const words = norm(query).split(/\s+/).filter(Boolean);
  return PRODUCTS.filter((p) => {
    const text = norm([p.name, p.tagline[lang], p.description[lang], themeCollection(p)?.title[lang] ?? "", p.kind].join(" "));
    return words.every((w) => text.includes(w));
  });
}
