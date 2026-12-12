import type { Metadata } from "next";
import { Montserrat } from "next/font/google";
import "./admin.css";

const montserrat = Montserrat({ subsets: ["latin"], weight: ["400", "500", "600", "700", "800"], variable: "--font-montserrat" });

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin Nanudi" },
  robots: { index: false, follow: false },
};

// Every admin page depends on who's signed in.
export const dynamic = "force-dynamic";

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={montserrat.variable}>
      <body>{children}</body>
    </html>
  );
}
