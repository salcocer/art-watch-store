import type { Locale } from "@/i18n/config";

/** The Three Kings notice goes away by itself when 6 January starts in Spain. */
const UNTIL = Date.parse("2027-01-06T00:00:00+01:00");

const TEXT: Record<Locale, string> = {
  es: "Los pedidos nuevos pueden llegar después del 6 de enero (Reyes).",
  en: "New orders may arrive after 6 January (Three Kings' Day).",
};

export function NoticeBar({ lang, now = new Date() }: { lang: Locale; now?: Date }) {
  if (now.getTime() >= UNTIL) return null;
  return (
    <p className="notice-bar" role="note">
      {TEXT[lang]}
    </p>
  );
}
