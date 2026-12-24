import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Photos uploaded in the admin panel live in R2, public at files.nanudi.es
  // (src/lib/uploads.ts). next/image only optimises remote images from hosts listed here.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "files.nanudi.es", pathname: "/**" }],
  },
  experimental: {
    agentUpgrade: "security",
  },
  // `npm run dev` behind a Cloudflare quick tunnel: Instagram and Meta only send people back to an https address.
  allowedDevOrigins: ["*.trycloudflare.com"],
  async redirects() {
    // The post's old address said "hand-painted"; the dials are printed.
    return ["", "/en"].map((lang) => ({
      source: `${lang}/blog/care-hand-painted-watch`,
      destination: `${lang}/blog/care-nanudi-watch`,
      permanent: true,
    }));
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // No other site may show these pages in a frame (clickjacking, mainly on /admin).
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
        ],
      },
    ];
  },
};

export default nextConfig;

// `npm run dev` gets local copies of the Cloudflare bindings (R2, Images, D1…) through getCloudflareContext().
initOpenNextCloudflareForDev();
