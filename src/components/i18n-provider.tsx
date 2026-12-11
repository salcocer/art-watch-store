"use client";

import { createContext, useContext } from "react";
import type { Locale } from "@/i18n/config";
import type { Dict } from "@/i18n/es";

interface I18n {
  lang: Locale;
  ui: Dict["ui"];
}

const Ctx = createContext<I18n | null>(null);

/** Gives client components the current language and the UI strings. */
export function I18nProvider({ lang, ui, children }: I18n & { children: React.ReactNode }) {
  return <Ctx.Provider value={{ lang, ui }}>{children}</Ctx.Provider>;
}

export function useI18n(): I18n {
  const value = useContext(Ctx);
  if (!value) throw new Error("useI18n needs <I18nProvider>");
  return value;
}
