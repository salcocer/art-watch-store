// Spanish is the default and lives at the root (/collections/all).
// English lives under /en (/en/collections/all). src/proxy.ts does the routing.

export const LOCALES = ["es", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "es";

export const isLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

/** A path in the given language: "/collections/all" → "/en/collections/all" for English. */
export function localePath(lang: Locale, path = "/"): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (lang === DEFAULT_LOCALE) return clean;
  return clean === "/" ? `/${lang}` : `/${lang}${clean}`;
}

/** The same page in the other language, from a browser pathname. */
export function switchLocalePath(pathname: string, to: Locale): string {
  const bare = pathname.replace(/^\/(en|es)(?=\/|$)/, "") || "/";
  return localePath(to, bare);
}

/** Replaces {name} placeholders: fmt("{n} items", { n: 3 }). */
export function fmt(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{(\w+)\}/g, (_, key: string) => String(vars[key] ?? `{${key}}`));
}
