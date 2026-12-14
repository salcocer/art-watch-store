import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern";
import { describe, expect, it } from "vitest";
import { isOurUpload } from "@/lib/admin/storage";
import nextConfig from "../../next.config";

// Photos uploaded in the admin panel are shown on the shop through next/image,
// which only loads remote images from hosts in next.config.ts. Every kind of URL
// the upload code produces must be accepted there, or the photos break on the shop.

// What src/lib/admin/storage.ts stores: Vercel Blob in production, public/uploads locally.
const UPLOADED = ["https://ab12cd34ef56gh78.public.blob.vercel-storage.com/nanudi/product/0b6f1c2e.jpg", "/uploads/product/0b6f1c2e.jpg"];

describe("uploaded photos", () => {
  it.each(UPLOADED)("%s is recognised as an upload", (url) => {
    expect(isOurUpload(url)).toBe(true);
  });

  it.each(UPLOADED.filter((u) => u.startsWith("https://")))("next/image is allowed to load %s", (url) => {
    expect(hasRemoteMatch([], nextConfig.images?.remotePatterns ?? [], new URL(url))).toBe(true);
  });

  it.each(["https://example.com/nanudi/product/x.jpg", "https://evil.public.blob.vercel-storage.com.example.com/nanudi/x.jpg", "/uploads/../.env.local", "javascript:alert(1)"])(
    "%s is not accepted",
    (url) => {
      expect(isOurUpload(url)).toBe(false);
    },
  );

  it("next/image doesn't load arbitrary hosts", () => {
    expect(hasRemoteMatch([], nextConfig.images?.remotePatterns ?? [], new URL("https://example.com/photo.jpg"))).toBe(false);
  });
});
