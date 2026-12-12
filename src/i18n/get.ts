import "server-only";
import { notFound } from "next/navigation";
import { lang as rootLang } from "next/root-params";
import { isLocale, type Locale } from "./config";
import { en } from "./en";
import { es, type Dict } from "./es";
import { getOverrides } from "@/lib/content-server";

const DICTS: Record<Locale, Dict> = { es, en };

/** The current page's language, from the [lang] segment. */
export async function getLang(): Promise<Locale> {
  const value = await rootLang();
  if (!value || !isLocale(value)) notFound();
  return value;
}

/** Applies text edited in Admin → Contenido → Textos. Only existing text can be overridden. */
function withOverrides(dict: Dict, overrides: Record<string, string>): Dict {
  const keys = Object.keys(overrides);
  if (!keys.length) return dict;
  const copy = structuredClone(dict) as unknown as Record<string, unknown>;
  for (const key of keys) {
    const path = key.split(".");
    let node: Record<string, unknown> | undefined = copy;
    for (const part of path.slice(0, -1)) node = node?.[part] as Record<string, unknown> | undefined;
    const last = path.at(-1)!;
    if (node && typeof node[last] === "string") node[last] = overrides[key];
  }
  return copy as unknown as Dict;
}

/** The current language and its text. */
export async function getDict(): Promise<{ lang: Locale; t: Dict }> {
  const lang = await getLang();
  return { lang, t: withOverrides(DICTS[lang], await getOverrides(lang)) };
}

export const dictFor = (lang: Locale) => DICTS[lang];
