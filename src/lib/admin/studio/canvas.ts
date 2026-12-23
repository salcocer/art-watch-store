// Small <canvas> helpers for the studio. Browser only. No ctx.filter: Safari
// doesn't have it, so blurs are done by shrinking and enlarging.

export type Source = ImageBitmap | HTMLCanvasElement | HTMLImageElement;

export function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(width);
  c.height = Math.round(height);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  return [c, g] as const;
}

/** A photo, turned upright (EXIF). The URL must be same-origin, or the canvas can't be read. */
export async function loadImage(src: string | Blob) {
  let blob: Blob;
  if (typeof src === "string") {
    const res = await fetch(src);
    if (!res.ok) throw new Error(`No se ha podido cargar ${src}`);
    blob = await res.blob();
  } else blob = src;
  return createImageBitmap(blob, { imageOrientation: "from-image" });
}

export function toBlob(c: HTMLCanvasElement, type = "image/jpeg", quality = 0.9): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error("No se ha podido crear la imagen."))), type, quality));
}

/** A region of an image resized to w × h, halving in steps so big reductions stay sharp. */
export function resize(img: Source, w: number, h: number, sx = 0, sy = 0, sw = img.width, sh = img.height) {
  let src: Source = img;
  while (sw > w * 2 && sh > h * 2) {
    const [c, g] = canvas(sw / 2, sh / 2);
    g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    src = c;
    sx = sy = 0;
    sw = c.width;
    sh = c.height;
  }
  const [c, g] = canvas(w, h);
  g.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

/** A soft blur of about `radius` pixels, the same size as the input. */
export function blur(img: Source, radius: number) {
  const f = Math.max(1, radius / 1.5);
  let small = resize(img, Math.max(2, img.width / f), Math.max(2, img.height / f));
  for (let i = 0; i < 2; i++) small = resize(resize(small, small.width / 2 + 1, small.height / 2 + 1), small.width, small.height);
  return resize(small, img.width, img.height);
}

export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
