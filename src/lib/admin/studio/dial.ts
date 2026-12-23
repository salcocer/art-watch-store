// The dial itself: the artwork cropped square, plus the hour markers and NANUDI
// (same place and size as the printed dials), and the drilling cross only on the
// file that gets printed. Browser only.

import { canvas, loadImage, resize, toBlob, type Source } from "./canvas";

export type Crop = { zoom: number; /** Centre of the square, as a fraction of the artwork. */ x: number; y: number };
export type MarkerColor = "auto" | "white" | "black";

/** The square of the artwork that ends up on the dial, in artwork pixels. */
export function cropBox(art: { width: number; height: number }, crop: Crop) {
  const side = Math.min(art.width, art.height) / Math.max(1, crop.zoom);
  const left = Math.min(art.width - side, Math.max(0, crop.x * art.width - side / 2));
  const top = Math.min(art.height - side, Math.max(0, crop.y * art.height - side / 2));
  return { left, top, side };
}

export function squareArt(art: Source, crop: Crop, size: number) {
  const { left, top, side } = cropBox(art, crop);
  return resize(art, size, size, left, top, side, side);
}

/** How much of the lettering and of the marker ring a colour would be hard to read on (0 to 1 each). */
function hardToRead(square: HTMLCanvasElement) {
  const n = 200;
  const data = resize(square, n, n).getContext("2d")!.getImageData(0, 0, n, n).data;
  const lin = (v: number) => (v / 255) ** 2.2;
  const poor = { word: { white: 0, black: 0, all: 0 }, ring: { white: 0, black: 0, all: 0 } };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const word = Math.abs(x + 0.5 - n / 2) < n * 0.13 && Math.abs(y + 0.5 - n * 0.293) < n * 0.016;
      const r = Math.hypot(x + 0.5 - n / 2, y + 0.5 - n / 2) / n;
      if (!word && (r < 0.385 || r > 0.465)) continue;
      const i = (y * n + x) * 4;
      const lum = 0.2126 * lin(data[i]!) + 0.7152 * lin(data[i + 1]!) + 0.0722 * lin(data[i + 2]!);
      const part = word ? poor.word : poor.ring;
      part.all++;
      if (1.05 / (lum + 0.05) < 2.2) part.white++;
      if ((lum + 0.05) / 0.05 < 2.2) part.black++;
    }
  const share = (p: { white: number; black: number; all: number }) => ({ white: p.white / p.all, black: p.black / p.all });
  return { word: share(poor.word), ring: share(poor.ring) };
}

/** White unless black reads clearly better over the lettering and the markers. */
function pickColor(square: HTMLCanvasElement) {
  const { word, ring } = hardToRead(square);
  return word.black + ring.black < word.white + ring.white - 0.1 ? "black" : "white";
}

let wordmark: Promise<ImageBitmap> | null = null;

async function drawPrint(g: CanvasRenderingContext2D, D: number, color: "white" | "black") {
  const word = await (wordmark ??= loadImage("/estudio/nanudi.png"));
  const layer = canvas(D, D);
  const l = layer[1];
  l.fillStyle = color === "white" ? "#fff" : "#0a0a0a";
  l.translate(D / 2, D / 2);
  for (let hour = 0; hour < 12; hour++) {
    l.save();
    l.rotate((hour * Math.PI) / 6);
    // Two bars at 12, one elsewhere.
    for (const off of hour === 0 ? [-0.0088, 0.0088] : [0]) {
      l.beginPath();
      l.roundRect((off - 0.0041) * D, -0.465 * D, 0.0082 * D, 0.0835 * D, 0.0015 * D);
      l.fill();
    }
    l.restore();
  }
  l.setTransform(1, 0, 0, 1, 0, 0);
  const w = 0.25975 * D;
  const h = 0.0305 * D;
  const tinted = canvas(w, h);
  tinted[1].drawImage(word, 0, 0, tinted[0].width, tinted[0].height);
  tinted[1].globalCompositeOperation = "source-in";
  tinted[1].fillStyle = l.fillStyle;
  tinted[1].fillRect(0, 0, w, h);
  l.drawImage(tinted[0], D / 2 - w / 2, 0.29275 * D - h / 2);

  g.save();
  g.shadowColor = color === "white" ? "rgba(0,0,0,0.4)" : "rgba(255,255,255,0.25)";
  g.shadowBlur = 0.004 * D;
  g.shadowOffsetX = g.shadowOffsetY = 0.0015 * D;
  g.drawImage(layer[0], 0, 0);
  g.restore();
}

/** The square dial as it appears on the watch: artwork, markers and NANUDI. */
export async function watchDial(art: Source, crop: Crop, color: MarkerColor, size = 2000) {
  const c = squareArt(art, crop, size);
  await drawPrint(c.getContext("2d")!, size, color === "auto" ? pickColor(c) : color);
  return c;
}

/** The round dial to print: 4000 px, with the drilling cross at the exact centre, sized to `mm` in print. */
export async function printDial(art: Source, crop: Crop, color: MarkerColor, mm: number) {
  const D = 4000;
  const dial = await watchDial(art, crop, color, D);
  const [c, g] = canvas(D, D);
  g.beginPath();
  g.arc(D / 2, D / 2, D / 2, 0, Math.PI * 2);
  g.clip();
  g.drawImage(dial, 0, 0);
  const cross = (arm: number, width: number, fill: string) => {
    g.fillStyle = fill;
    g.fillRect(D / 2 - arm, D / 2 - width / 2, arm * 2, width);
    g.fillRect(D / 2 - width / 2, D / 2 - arm, width, arm * 2);
  };
  cross(38, 17, "#000");
  cross(33, 7, "#fff");
  return withDpi(await toBlob(c, "image/png"), D / (mm / 1000));
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

export function crc32(data: Uint8Array) {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]!) & 255]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** Adds a pHYs chunk (pixels per metre) after the PNG header, so it prints at the right size. */
async function withDpi(png: Blob, perMetre: number) {
  const data = new Uint8Array(await png.arrayBuffer());
  const chunk = new Uint8Array(21);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, 9);
  chunk.set([0x70, 0x48, 0x59, 0x73], 4);
  view.setUint32(8, Math.round(perMetre));
  view.setUint32(12, Math.round(perMetre));
  chunk[16] = 1;
  view.setUint32(17, crc32(chunk.subarray(4, 17)));
  const at = 33; // signature (8) + IHDR (25)
  const parts: BlobPart[] = [data.subarray(0, at), chunk];
  // Drop any pHYs the browser wrote itself.
  let i = at;
  while (i < data.length) {
    const len = new DataView(data.buffer, i).getUint32(0) + 12;
    if (String.fromCharCode(...data.subarray(i + 4, i + 8)) !== "pHYs") parts.push(data.subarray(i, i + len));
    i += len;
  }
  return new Blob(parts, { type: "image/png" });
}

export type Warning = { tone: "warn" | "info"; text: string };

/** Things to look at before creating the watch: a small artwork, or lettering that won't read. */
export function warnings(art: { width: number; height: number }, crop: Crop, dial: HTMLCanvasElement, color: MarkerColor): Warning[] {
  const out: Warning[] = [];
  const side = Math.round(cropBox(art, crop).side);
  if (side < 900)
    out.push({ tone: "warn", text: `La parte de la imagen que se usa mide ${side} px: impresa a 38 mm y en las fotos puede verse borrosa. Lo ideal son 1000 px o más; prueba con menos zoom o una imagen más grande.` });
  const used = color === "auto" ? pickColor(dial) : color;
  // `dial` here is the artwork alone, without the lettering.
  if (hardToRead(dial).word[used] > 0.25)
    out.push({ tone: "warn", text: `NANUDI en ${used === "white" ? "blanco" : "negro"} puede no leerse bien sobre esta parte de la imagen. Cambia el color de las letras o mueve el dibujo.` });
  return out;
}
