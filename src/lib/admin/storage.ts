import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { getDb } from "@/db";
import { files } from "@/db/schema";

// Uploaded images: Vercel Blob in production (BLOB_READ_WRITE_TOKEN), and
// public/uploads/ in local development. Every image is turned upright, resized
// and saved as JPEG.

export type Purpose = "product" | "artwork" | "finished" | "sketch" | "banner" | "hero" | "reference" | "blog";

const SIZE: Record<Purpose, { max: number; square?: boolean }> = {
  product: { max: 2000, square: true },
  artwork: { max: 2400 },
  finished: { max: 1600 },
  sketch: { max: 1600 },
  banner: { max: 2400 },
  hero: { max: 2560 },
  reference: { max: 1600 },
  blog: { max: 1600 },
};

export async function saveImage(input: Buffer, purpose: Purpose, createdBy: number | null) {
  const { max, square } = SIZE[purpose];
  let img = sharp(input, { failOn: "error" }).rotate();
  img = square ? img.resize(max, max, { fit: "cover", position: "attention" }) : img.resize(max, max, { fit: "inside", withoutEnlargement: true });
  const { data, info } = await img.flatten({ background: "#f9f9f9" }).jpeg({ quality: 82, progressive: true, mozjpeg: true }).toBuffer({ resolveWithObject: true });
  return storeFile(data, `${purpose}/${randomUUID()}.jpg`, "image/jpeg", purpose, createdBy, info.width, info.height);
}

export async function storeFile(data: Buffer, pathname: string, contentType: string, purpose: string, createdBy: number | null, width?: number, height?: number) {
  let url: string;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { put } = await import("@vercel/blob");
    const blob = await put(`nanudi/${pathname}`, data, { access: "public", contentType, addRandomSuffix: false });
    url = blob.url;
  } else {
    const full = path.join(process.cwd(), "public", "uploads", pathname);
    await mkdir(path.dirname(full), { recursive: true });
    await writeFile(full, data);
    url = `/uploads/${pathname}`;
  }
  const db = await getDb();
  await db.insert(files).values({ url, pathname, contentType, size: data.length, width: width ?? null, height: height ?? null, purpose, createdBy });
  return { url, width, height };
}

/** Only accept URLs of files uploaded through the panel. */
export function isOurUpload(url: string) {
  if (url.startsWith("/uploads/") && !url.includes("..")) return true;
  try {
    return new URL(url).hostname.endsWith(".public.blob.vercel-storage.com");
  } catch {
    return false;
  }
}
