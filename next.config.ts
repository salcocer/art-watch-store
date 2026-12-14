import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Loaded by Node at runtime: the embedded dev database ships its own WebAssembly files.
  serverExternalPackages: ["@electric-sql/pglite"],
  // Files read at runtime: base watch photos for mockups, and database migrations.
  outputFileTracingIncludes: {
    "/api/admin/mockup": ["./assets/mockups/**"],
    "/**": ["./drizzle/**"],
  },
  // Photos uploaded in the admin panel live on Vercel Blob (src/lib/admin/storage.ts).
  // next/image only optimises remote images from hosts listed here.
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com", pathname: "/nanudi/**" }],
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
