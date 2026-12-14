import { hasRemoteMatch } from "next/dist/shared/lib/match-remote-pattern";
import { describe, expect, it } from "vitest";
import { isOurUpload, sameOriginUpload, servedByApp, uploadKey } from "@/lib/uploads";
import nextConfig from "../../next.config";

// Photos uploaded in the admin panel live in R2 (src/lib/admin/storage.ts) and are
// shown on the shop through next/image, which only loads remote images from hosts in
// next.config.ts. Every address the upload code produces must be accepted there, or
// the photos break on the shop.

const KEY = "product/0b6f1c2e-76b0-4ce2-b4c3-31b04d1bb246.jpg";
// What storeFile() returns: the bucket's public domain in production, the app's own /files/ route otherwise.
const PUBLIC = `https://files.nanudi.com/${KEY}`;
const APP = `/files/${KEY}`;

describe("uploaded photos", () => {
  it.each([PUBLIC, APP, "/uploads/product/old-local.jpg"])("%s is recognised as an upload", (url) => {
    expect(isOurUpload(url)).toBe(true);
  });

  it("finds the storage key behind both addresses", () => {
    expect(uploadKey(PUBLIC)).toBe(KEY);
    expect(uploadKey(APP)).toBe(KEY);
    expect(sameOriginUpload(PUBLIC)).toBe(APP);
  });

  it("lets next/image load the public bucket address", () => {
    expect(hasRemoteMatch([], nextConfig.images?.remotePatterns ?? [], new URL(PUBLIC))).toBe(true);
  });

  it("serves /files/ addresses as they are (Cloudflare's optimiser only reads built files)", () => {
    expect(servedByApp(APP)).toBe(true);
    expect(servedByApp(PUBLIC)).toBe(false);
    expect(servedByApp("/images/products/sora/detalle.jpg")).toBe(false);
  });

  it.each([
    "https://example.com/product/x.jpg",
    "https://files.nanudi.com.example.com/product/x.jpg",
    "http://files.nanudi.com/product/x.jpg",
    `https://files.nanudi.com/${KEY}?x=1`,
    "/files/../.env.local",
    "/files/product/../../secret.jpg",
    "/files/product/x.svg",
    "/uploads/../.env.local",
    "javascript:alert(1)",
  ])("%s is not accepted", (url) => {
    expect(isOurUpload(url)).toBe(false);
  });

  it("next/image doesn't load arbitrary hosts", () => {
    expect(hasRemoteMatch([], nextConfig.images?.remotePatterns ?? [], new URL("https://example.com/photo.jpg"))).toBe(false);
  });
});
