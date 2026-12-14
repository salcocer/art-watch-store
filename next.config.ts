import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded by Node at runtime: the embedded dev database ships its own WebAssembly files.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Photos uploaded in the admin panel live in R2, public at files.nanudi.com
  // (src/lib/uploads.ts). next/image only optimises remote images from hosts listed here.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "files.nanudi.com", pathname: "/**" }],
  },
  experimental: {
    agentUpgrade: "security",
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
