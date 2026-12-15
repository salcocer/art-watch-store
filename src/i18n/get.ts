import "server-only";
import { notFound } from "next/navigation";
import { lang as rootLang } from "next/root-params";
import { isLocale, type Locale } from "./config";
import { en } from "./en";
import { es, type Dict } from "./es";
import { getOverrides } from "@/lib/content-server";
import { withOverrides } from "./overrides";

const DICTS: Record<Locale, Dict> = { es, en };

/** The current page's language, from the [lang] segment. */
export async function getLang(): Promise<Locale> {
  const value = await rootLang();
  if (!value || !isLocale(value)) notFound();
  return value;
}

/** The current language and its text. */
export async function getDict(): Promise<{ lang: Locale; t: Dict }> {
  const lang = await getLang();
  return { lang, t: withOverrides(DICTS[lang], await getOverrides(lang)) };
}

export const dictFor = (lang: Locale) => DICTS[lang];
