// The five product photos, drawn in the admin's browser: the dial is laid onto
// each base watch photo (with the bezel's shade and the glass glint), then the
// silver hands are drawn over it. No AI and nothing sent anywhere.

import { blur, canvas, clamp, loadImage, resize, toBlob } from "./canvas";
import { MATERIALS, type Material, type Measure, type PhotoName } from "./bases";
import { squareArt, watchDial, type Crop, type MarkerColor } from "./dial";

type P = [number, number];

function putDial(g: CanvasRenderingContext2D, dial: HTMLCanvasElement, m: Measure) {
  const { c, a, b, th } = m.dial;
  const R = Math.floor(Math.max(a, b) + 8);
  const x0 = Math.floor(c[0]) - R;
  const y0 = Math.floor(c[1]) - R;
  const size = 2 * R;
  const n = Math.min(dial.width, Math.ceil(2 * Math.max(a, b)));
  const src = resize(dial, n, n).getContext("2d")!.getImageData(0, 0, n, n).data;
  const out = g.getImageData(x0, y0, size, size);
  const o = out.data;
  const cos = Math.cos(th);
  const sin = Math.sin(th);
  // Inverse of R(th)·diag(a, b)·R(-th): photo pixels → unit disc.
  const i00 = (cos * cos) / a + (sin * sin) / b;
  const i01 = cos * sin * (1 / a - 1 / b);
  const i11 = (sin * sin) / a + (cos * cos) / b;
  const roll = (m.roll * Math.PI) / 180;
  const cr = Math.cos(roll);
  const sr = Math.sin(roll);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x0 + x - c[0];
      const py = y0 + y - c[1];
      const qx = i00 * px + i01 * py;
      const qy = i01 * px + i11 * py;
      const r = Math.hypot(qx, qy);
      const alpha = clamp((1.008 - r) * Math.min(a, b) + 0.5);
      if (!alpha) continue;
      // The same point on the upright artwork.
      const u = clamp(((cr * qx + sr * qy) * n) / 2 + n / 2 - 0.5, 0, n - 1.001);
      const v = clamp(((-sr * qx + cr * qy) * n) / 2 + n / 2 - 0.5, 0, n - 1.001);
      const u0 = u | 0;
      const v0 = v | 0;
      const fx = u - u0;
      const fy = v - v0;
      const s = (v0 * n + u0) * 4;
      // Shade near the bezel (stronger top left) and a glint on the glass.
      const edge = clamp((r - 0.86) / 0.14) ** 2;
      const shade = 1 - edge * (0.34 + 0.12 * clamp(-(qx + qy), 0, 1.4));
      let da = Math.atan2(qy, qx) + (132 * Math.PI) / 180;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      const arc = Math.exp(-(((r - 0.915) / 0.035) ** 2) - (da / 0.38) ** 2);
      const glint = clamp(arc * 0.33 + clamp(-(qx + qy) * 0.7) * 0.05);
      const d = (y * size + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const top = src[s + ch]! * (1 - fx) + src[s + 4 + ch]! * fx;
        const bottom = src[s + n * 4 + ch]! * (1 - fx) + src[s + n * 4 + 4 + ch]! * fx;
        const value = (top * (1 - fy) + bottom * fy) * shade * (1 - glint) + 255 * glint;
        o[d + ch] = o[d + ch]! * (1 - alpha) + value * alpha;
      }
    }
  }
  g.putImageData(out, x0, y0);
}

function drawHands(g: CanvasRenderingContext2D, m: Measure) {
  const { hands, k } = m;
  const hub = hands.hub;
  const W = g.canvas.width;
  const H = g.canvas.height;

  const frame = (tip: P, tail: P) => {
    const L = Math.hypot(tip[0] - hub[0], tip[1] - hub[1]);
    const u: P = [(tip[0] - hub[0]) / L, (tip[1] - hub[1]) / L];
    let v: P = [-u[1], u[0]];
    if (-v[0] - v[1] < 0) v = [-v[0], -v[1]]; // lit side top left
    const Lt = Math.hypot(tail[0] - hub[0], tail[1] - hub[1]);
    const at = (a: number, b: number): P => [hub[0] + u[0] * a + v[0] * b, hub[1] + u[1] * a + v[1] * b];
    return { L, Lt, at };
  };
  const poly = (l: CanvasRenderingContext2D, points: P[], fill: string) => {
    l.beginPath();
    points.forEach(([x, y], i) => (i ? l.lineTo(x, y) : l.moveTo(x, y)));
    l.closePath();
    l.fillStyle = fill;
    l.fill();
  };
  const layer = (draw: (l: CanvasRenderingContext2D) => void, dx: number, dy: number, opacity: number) => {
    const [c, l] = canvas(W, H);
    draw(l);
    g.save();
    g.shadowColor = `rgba(60,25,0,${opacity})`;
    g.shadowOffsetX = dx * k;
    g.shadowOffsetY = dy * k;
    g.shadowBlur = 7 * k;
    g.drawImage(c, 0, 0);
    g.restore();
  };

  const hand = (tip: P, tail: P, w: number) => (l: CanvasRenderingContext2D) => {
    const { L, Lt, at } = frame(tip, tail);
    const tl = w * 1.5;
    const h = w / 2;
    const e = Math.max(0.6, w * 0.045);
    poly(l, [at(-Lt, h * 0.72), at(0, h), at(L - tl, h * 0.86), at(L, 0), at(L - tl, -h * 0.86), at(0, -h), at(-Lt, -h * 0.72)], "rgb(104,106,112)");
    poly(l, [at(-Lt + e, h * 0.72 - e), at(0, h - e), at(L - tl, h * 0.86 - e), at(L - e * 2.5, 0), at(-Lt + e, 0)], "rgb(236,238,242)");
    poly(l, [at(-Lt + e, -h * 0.72 + e), at(0, -h + e), at(L - tl, -h * 0.86 + e), at(L - e * 2.5, 0), at(-Lt + e, 0)], "rgb(170,173,180)");
    poly(l, [at(w * 0.9, h * 0.44), at(L - tl * 1.15, h * 0.4), at(L - tl * 0.85, 0), at(L - tl * 1.15, -h * 0.4), at(w * 0.9, -h * 0.44)], "rgb(250,250,248)");
    poly(l, [at(L - tl, h * 0.86 - e), at(L - e * 2.5, 0), at(L - tl * 0.72, 0)], "rgb(202,205,211)");
    poly(l, [at(L - tl, -h * 0.86 + e), at(L - e * 2.5, 0), at(L - tl * 0.72, 0)], "rgb(118,121,128)");
  };
  const second = (tip: P, tail: P, w: number) => (l: CanvasRenderingContext2D) => {
    const { L, Lt, at } = frame(tip, tail);
    const h = w / 2;
    poly(l, [at(-Lt, h * 1.15), at(-Lt * 0.35, h * 1.15), at(0, h), at(L, h * 0.34), at(L, -h * 0.34), at(0, -h), at(-Lt * 0.35, -h * 1.15), at(-Lt, -h * 1.15)], "rgb(108,110,118)");
    poly(l, [at(-Lt + 0.5, h * 0.7), at(0, h * 0.62), at(L - 0.5, h * 0.14), at(L - 0.5, -h * 0.05), at(0, 0), at(-Lt + 0.5, 0)], "rgb(240,242,246)");
    poly(l, [at(-Lt + 0.5, 0), at(0, 0), at(L - 0.5, -h * 0.05), at(0, -h * 0.55), at(-Lt + 0.5, -h * 0.65)], "rgb(178,181,188)");
  };

  layer(hand(hands.h, hands.ht, hands.wh * 1.02), 7, 9, 0.3);
  layer(hand(hands.m, hands.mt, hands.wm * 1.04), 9, 12, 0.28);
  layer(second(hands.s, hands.st, hands.ws * 1.2), 12, 16, 0.24);

  // The centre cap, turned metal.
  const r = hands.hr;
  const size = Math.ceil(r * 2) + 2;
  const [cap, cg] = canvas(size, size);
  const px = cg.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - size / 2;
      const dy = y + 0.5 - size / 2;
      const rr = Math.hypot(dx, dy) / r;
      const val = clamp(188 + 52 * Math.cos(2 * (Math.atan2(dy, dx) + 2.2)) * clamp(rr) - (rr > 0.82 ? 28 : 0) + (rr > 0.66 && rr <= 0.82 ? 22 : 0), 70, 250);
      px.data.set([val, val + 2, val + 7, 255 * clamp((1 - rr) * r + 0.5)], (y * size + x) * 4);
    }
  cg.putImageData(px, 0, 0);
  g.drawImage(cap, hub[0] - size / 2, hub[1] - size / 2);
  const dot = (rad: number, off: number, fill: string) => {
    g.beginPath();
    g.arc(hub[0] + off, hub[1] + off, rad, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
  };
  dot(r * 0.3, 0, "rgb(96,98,104)");
  dot(r * 0.17, -r * 0.05, "rgb(235,237,242)");
}

/* ───────────── The wide banner ───────────── */

/** The artwork's main colours (k-means on a tiny copy), most telling first. */
function palette(art: HTMLCanvasElement) {
  const px = resize(art, 40, 40).getContext("2d")!.getImageData(0, 0, 40, 40).data;
  const points: number[][] = [];
  for (let i = 0; i < px.length; i += 4) points.push([px[i]!, px[i + 1]!, px[i + 2]!]);
  const lum = (c: number[]) => 0.3 * c[0]! + 0.59 * c[1]! + 0.11 * c[2]!;
  const sorted = [...points].sort((a, b) => lum(a) - lum(b));
  let centres = [0.1, 0.37, 0.63, 0.9].map((q) => [...sorted[Math.floor(q * (sorted.length - 1))]!]);
  let count = [0, 0, 0, 0];
  for (let pass = 0; pass < 12; pass++) {
    const sum = centres.map(() => [0, 0, 0]);
    count = [0, 0, 0, 0];
    for (const p of points) {
      let best = 0;
      let bd = Infinity;
      centres.forEach((c, i) => {
        const d = (p[0]! - c[0]!) ** 2 + (p[1]! - c[1]!) ** 2 + (p[2]! - c[2]!) ** 2;
        if (d < bd) [best, bd] = [i, d];
      });
      count[best]!++;
      for (let ch = 0; ch < 3; ch++) sum[best]![ch]! += p[ch]!;
    }
    centres = centres.map((c, i) => (count[i] ? sum[i]!.map((s) => s / count[i]!) : c));
  }
  const score = (c: number[], i: number) => {
    const max = Math.max(...c);
    const sat = max ? (max - Math.min(...c)) / max : 0;
    return (count[i]! / points.length) * (0.25 + sat) * (0.3 + max / 255);
  };
  return centres.map((c, i) => ({ c, s: score(c, i) })).sort((a, b) => b.s - a.s).map((x) => x.c);
}

/** A studio backdrop in the artwork's own colours: its top left corner, darkened, on the left; its right side behind the watch. */
function backdrop(art: HTMLCanvasElement, W: number, H: number) {
  const average = (x: number, y: number, w: number, h: number) => {
    const px = resize(art, 8, 8, x * art.width, y * art.height, w * art.width, h * art.height).getContext("2d")!.getImageData(0, 0, 8, 8).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < px.length; i += 4) for (let ch = 0; ch < 3; ch++) sum[ch]! += px[i + ch]! / 64;
    return sum;
  };
  const left = average(0, 0, 0.3, 0.3).map((v) => v * 0.6);
  // Kept from going black or white, so the watch always stands out.
  const side = average(0.7, 0.1, 0.3, 0.5);
  const lum = 0.3 * side[0]! + 0.59 * side[1]! + 0.11 * side[2]!;
  const right = side.map((v) => (lum > 190 ? v * 0.85 : v * 1.12 + 12));
  const soft = blur(resize(art, W / 4, H / 4), 28).getContext("2d")!.getImageData(0, 0, W / 4, H / 4).data;
  const data = new ImageData(W, H);
  let seed = 1;
  for (let y = 0; y < H; y++) {
    const floor = 1 - 0.22 * clamp((y - 1230) / 210);
    for (let x = 0; x < W; x++) {
      const t = clamp((x / (W - 1) - 0.05) / 0.85);
      const halo = Math.exp(-(((x - 1990) / 480) ** 2 + ((y - 640) / 520) ** 2)) * 38;
      seed = (seed * 16807) % 2147483647;
      const noise = (seed / 2147483647 - 0.5) * 3.6;
      const s = ((y >> 2) * (W / 4) + (x >> 2)) * 4;
      const i = (y * W + x) * 4;
      for (let ch = 0; ch < 3; ch++) data.data[i + ch] = ((left[ch]! * (1 - t) + right[ch]! * t) * 0.82 + soft[s + ch]! * 0.18 + halo) * floor + noise;
      data.data[i + 3] = 255;
    }
  }
  return data;
}

async function banner(folder: string, dial: HTMLCanvasElement, art: HTMLCanvasElement, m: Measure) {
  const [photo, mask] = await Promise.all([loadImage(`/estudio/${folder}/1-banner.jpg`), loadImage(`/estudio/${folder}/banner-mask.png`)]);
  const W = photo.width;
  const H = photo.height;
  const [watch, wg] = canvas(W, H);
  wg.drawImage(photo, 0, 0);
  putDial(wg, dial, m);
  drawHands(wg, m);
  const [, mg] = canvas(W, H);
  mg.drawImage(mask, 0, 0);
  const alpha = mg.getImageData(0, 0, W, H).data;
  const im = wg.getImageData(0, 0, W, H).data;
  const out = backdrop(art, W, H);
  const o = out.data;
  let bottom = 0;
  for (let i = 0; i < W * H; i++) if (alpha[i * 4]! > 127) bottom = (i / W) | 0;
  // Reflection on the floor.
  const h = Math.min(H - bottom - 1, 190);
  if (h > 0) {
    const soft = blur(watch, 3).getContext("2d")!.getImageData(0, 0, W, H).data;
    for (let row = 0; row < h; row++) {
      const from = bottom - 1 - row;
      const fade = 0.38 * (1 - row / (h - 1 || 1));
      for (let x = 0; x < W; x++) {
        const s = (from * W + x) * 4;
        const a = (alpha[s]! / 255) * fade;
        if (!a) continue;
        const d = ((bottom + row) * W + x) * 4;
        for (let ch = 0; ch < 3; ch++) o[d + ch] = o[d + ch]! * (1 - a) + soft[s + ch]! * a;
      }
    }
  }
  for (let i = 0; i < o.length; i += 4) {
    const a = alpha[i]! / 255;
    if (!a) continue;
    for (let ch = 0; ch < 3; ch++) o[i + ch] = im[i + ch]! * a + o[i + ch]! * (1 - a);
  }
  const [result, rg] = canvas(W, H);
  rg.putImageData(out, 0, 0);
  return result;
}

/* ───────────── The five ───────────── */

export type ProductPhotos = Record<"carousel" | "watch" | "background" | "wrist" | "wrist2", Blob>;

export async function makePhotos(artwork: ImageBitmap, crop: Crop, color: MarkerColor, material: Material, onStep?: (text: string) => void): Promise<ProductPhotos> {
  const { folder, photos } = MATERIALS[material];
  const dial = await watchDial(artwork, crop, color);
  const art = squareArt(artwork, crop, 2000);

  const onWatch = async (name: Exclude<PhotoName, "1-banner">) => {
    const photo = await loadImage(`/estudio/${folder}/${name}.jpg`);
    const [c, g] = canvas(photo.width, photo.height);
    g.drawImage(photo, 0, 0);
    putDial(g, dial, photos[name]);
    drawHands(g, photos[name]);
    return toBlob(c, "image/jpeg", 0.87);
  };
  // Lets the progress text show between the heavier steps.
  const step = async (text: string) => {
    onStep?.(text);
    await new Promise((r) => setTimeout(r, 30));
  };

  await step("Foto del reloj…");
  const watch = await onWatch("detalle");
  await step("Fotos en la muñeca…");
  const wrist = await onWatch("muneca");
  const wrist2 = await onWatch("muneca-2");
  await step("Foto del carrusel…");
  const carousel = await toBlob(await banner(folder, dial, art, photos["1-banner"]), "image/jpeg", 0.9);
  return { carousel, watch, background: await toBlob(art, "image/jpeg", 0.88), wrist, wrist2 };
}

/* ───────────── Live preview ───────────── */

const PREVIEW = 640;
const scaled = (m: Measure, s: number): Measure => {
  const p = ([x, y]: P): P => [x * s, y * s];
  const h = m.hands;
  return {
    roll: m.roll,
    k: m.k * s,
    dial: { c: p(m.dial.c), a: m.dial.a * s, b: m.dial.b * s, th: m.dial.th },
    hands: { hub: p(h.hub), h: p(h.h), ht: p(h.ht), m: p(h.m), mt: p(h.mt), s: p(h.s), st: p(h.st), wh: h.wh * s, wm: h.wm * s, ws: h.ws * s, hr: h.hr * s },
  };
};

const bases = new Map<string, Promise<HTMLCanvasElement>>();

/** A small close-up of the watch with this dial, quick enough to redraw while dragging. */
export async function drawPreview(target: HTMLCanvasElement, dial: HTMLCanvasElement, material: Material) {
  const { folder, photos } = MATERIALS[material];
  let base = bases.get(folder);
  if (!base) bases.set(folder, (base = loadImage(`/estudio/${folder}/detalle.jpg`).then((p) => resize(p, PREVIEW, PREVIEW))));
  const photo = await base;
  const m = scaled(photos.detalle, PREVIEW / 2000);
  target.width = target.height = PREVIEW;
  const g = target.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(photo, 0, 0);
  putDial(g, dial, m);
  drawHands(g, m);
}

/** Three colours of the artwork, for the drawing shown while a product has no photos. */
export function artColors(art: HTMLCanvasElement) {
  return palette(art)
    .slice(0, 3)
    .map((c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`);
}
