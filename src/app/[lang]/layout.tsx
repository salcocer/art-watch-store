import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { CartDrawer } from "@/components/cart-drawer";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { I18nProvider } from "@/components/i18n-provider";
import { SearchModal } from "@/components/search-modal";
import { LOCALES } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { buildNav } from "@/lib/nav";
import "../globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  style: ["normal", "italic"],
  variable: "--font-montserrat",
});

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getDict();
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
    title: { default: t.meta.title, template: "%s – Nanudi" },
    description: t.meta.description,
    alternates: { languages: { es: "/", en: "/en" } },
    openGraph: { siteName: "Nanudi", locale: lang === "es" ? "es_ES" : "en_GB" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { lang, t } = await getDict();
  return (
    <html lang={lang} className={montserrat.variable}>
      <body>
        <I18nProvider lang={lang} ui={t.ui}>
          <Header nav={buildNav(t, lang)} />
          <main id="main">{children}</main>
          <Footer t={t} lang={lang} />
          <CartDrawer />
          <SearchModal />
        </I18nProvider>
      </body>
    </html>
  );
}
