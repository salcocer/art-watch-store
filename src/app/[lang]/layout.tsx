import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import { CartDrawer } from "@/components/cart-drawer";
import { CatalogProvider } from "@/components/catalog-provider";
import { TrackVisit } from "@/components/clear-cart";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { I18nProvider } from "@/components/i18n-provider";
import { NoticeBar } from "@/components/notice-bar";
import { SearchModal } from "@/components/search-modal";
import { LOCALES } from "@/i18n/config";
import { getDict } from "@/i18n/get";
import { getCatalog, getStoreSettings } from "@/lib/catalog-server";
import { buildNav } from "@/lib/nav";
import "../globals.css";

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800", "900"],
  style: ["normal", "italic"],
  variable: "--font-montserrat",
});

// Pages read the catalog from the database (cached until the admin panel saves a
// change), so they render per request rather than at build time.
export const dynamic = "force-dynamic";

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
  const [{ lang, t }, catalog, store] = await Promise.all([getDict(), getCatalog(), getStoreSettings()]);
  return (
    <html lang={lang} className={montserrat.variable}>
      <body suppressHydrationWarning>
        <I18nProvider lang={lang} ui={t.ui}>
          <CatalogProvider data={catalog.data} settings={store}>
            <NoticeBar lang={lang} />
            {/* The home page's header is absolute: keep it below the notice. */}
            <div className="below-notice">
              <Header nav={buildNav(catalog, t, lang)} />
              <main id="main">{children}</main>
            </div>
            <Footer t={t} lang={lang} store={store} />
            <CartDrawer />
            <SearchModal />
            <TrackVisit />
          </CatalogProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
