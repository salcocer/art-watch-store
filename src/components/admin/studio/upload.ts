import { uploadImage } from "@/components/admin/image-upload";
import type { ProductPhotos } from "@/lib/admin/studio/photos";
import type { Piece } from "@/lib/admin/studio/social";

/** Uploads the five generated photos; returns their addresses by photo slot. */
export async function uploadPhotoSet(photos: ProductPhotos, onStep: (text: string) => void) {
  const urls: Record<string, string> = {};
  const entries = Object.entries(photos);
  for (const [i, [slot, blob]] of entries.entries()) {
    onStep(`Subiendo foto ${i + 1} de ${entries.length}…`);
    // The wide banner keeps its shape; the other four are square.
    const banner = slot === "carousel";
    urls[slot] = await uploadImage(new File([blob], `${slot}.jpg`, { type: "image/jpeg" }), banner ? "carousel" : "product", banner ? 2560 : 2400);
  }
  return urls;
}

async function uploadSocialFile(blob: Blob) {
  const form = new FormData();
  form.set("file", blob);
  const res = await fetch("/api/admin/social", { method: "POST", body: form });
  const body = (await res.json().catch(() => null)) as { url?: string; error?: string } | null;
  if (!res.ok || !body?.url) throw new Error(body?.error ?? "No se ha podido subir un archivo.");
  return body.url;
}

/** Uploads the reels and the carousel; returns them with addresses instead of files. */
export async function uploadSocialSet(pieces: Piece[], onStep: (text: string) => void) {
  const total = pieces.reduce((n, p) => n + p.media.length + (p.cover ? 1 : 0), 0);
  let done = 0;
  const up = (blob: Blob) => {
    onStep(`Guardando en el producto: archivo ${++done} de ${total}…`);
    return uploadSocialFile(blob);
  };
  const saved = [];
  for (const p of pieces) {
    const media: string[] = [];
    for (const blob of p.media) media.push(await up(blob));
    const cover = p.cover ? await up(p.cover) : media[0]!;
    saved.push({ kind: p.kind, title: p.title, media, cover, coverMs: p.coverMs ?? null, captions: p.captions });
  }
  return saved;
}
