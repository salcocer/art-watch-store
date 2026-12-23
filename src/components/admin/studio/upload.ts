import { uploadImage } from "@/components/admin/image-upload";
import type { ProductPhotos } from "@/lib/admin/studio/photos";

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
