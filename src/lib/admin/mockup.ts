import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

// Puts a dial artwork into a base watch photo and draws hands over it, for
// product photos before the real watch is photographed. The dial outline of
// each base photo was measured once (assets/mockups).

export type BaseModel = "leather" | "steel";

const ASSETS = path.join(process.cwd(), "assets", "mockups");
const OUT = 2000;
const N = 1600;

const MODELS: Record<BaseModel, { photo: string; c: [number, number]; ang: number; a: number; b: number; up: [number, number]; hands: "navy" | "silver"; grow?: number; clip?: string }> = {
  leather: { photo: "leather.jpg", c: [192, 348], ang: 0, a: 170.5, b: 169, up: [0, -1], hands: "navy" },
  steel: { photo: "steel.jpg", c: [221.1, 438.3], ang: (114.9 * Math.PI) / 180, a: 216.5, b: 197, up: [18, -192], hands: "silver", grow: 1.11, clip: "steel-dial.json" },
};

export const BASE_MODELS: { value: BaseModel; label: string }[] = [
  { value: "leather", label: "Piel marrón, caja fina" },
  { value: "steel", label: "Acero, bisel estriado" },
];

/** A hand as an SVG polygon, at a clock angle (0 = 12 o'clock), in a 0..N box. */
function hand(angleDeg: number, length: number, width: number, tail: number, fill: string, stroke: string | null) {
  const r = N / 2;
  const t = (angleDeg * Math.PI) / 180;
  const [ux, uy] = [Math.sin(t), -Math.cos(t)];
  const [px, py] = [-uy, ux];
  const [L, W, T] = [length * r, width * r, tail * r];
  const pts = [
    [r - ux * T + (px * W) / 2, r - uy * T + (py * W) / 2],
    [r + ux * L * 0.92 + px * W * 0.35, r + uy * L * 0.92 + py * W * 0.35],
    [r + ux * L, r + uy * L],
    [r + ux * L * 0.92 - px * W * 0.35, r + uy * L * 0.92 - py * W * 0.35],
    [r - ux * T - (px * W) / 2, r - uy * T - (py * W) / 2],
  ];
  return `<polygon points="${pts.map((p) => p.map((v) => v.toFixed(1)).join(",")).join(" ")}" fill="${fill}" ${stroke ? `stroke="${stroke}" stroke-width="${(0.006 * N).toFixed(1)}" stroke-linejoin="round"` : ""}/>`;
}

function overlaySvg(style: "navy" | "silver") {
  const wide = style === "silver" ? 1.3 : 1;
  const [fill, stroke] = style === "navy" ? ["#1c2a4a", "rgba(255,255,255,0.9)"] : ["#eceef2", "rgba(30,34,40,0.92)"];
  const r = N / 2;
  const hands = [hand(305, 0.52, 0.065 * wide, 0.1, fill, stroke), hand(60, 0.8, 0.045 * wide, 0.12, fill, stroke), hand(210, 0.86, 0.012, 0.2, "#f16235", null)].join("");
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">
  <defs>
    <radialGradient id="v" cx="50%" cy="50%" r="50%">
      <stop offset="0.78" stop-color="#000" stop-opacity="0"/>
      <stop offset="0.92" stop-color="#000" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.38"/>
    </radialGradient>
    <linearGradient id="s" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0.26" stop-color="#fff" stop-opacity="0"/>
      <stop offset="0.42" stop-color="#fff" stop-opacity="0.1"/>
      <stop offset="0.58" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <filter id="d" x="-10%" y="-10%" width="120%" height="120%">
      <feDropShadow dx="${(0.006 * N).toFixed(1)}" dy="${(0.01 * N).toFixed(1)}" stdDeviation="${(0.006 * N).toFixed(1)}" flood-color="#000" flood-opacity="0.45"/>
    </filter>
  </defs>
  <rect width="${N}" height="${N}" fill="url(#v)"/>
  <g filter="url(#d)">${hands}<circle cx="${r}" cy="${r}" r="${0.035 * r}" fill="${fill}" stroke="${stroke}" stroke-width="${(0.006 * N).toFixed(1)}"/></g>
  <rect width="${N}" height="${N}" fill="url(#s)"/>
</svg>`);
}

/** The artwork cropped square (zoom ≥ 1 crops in; dx, dy shift it, −1..1), with hands, as a round dial. */
async function dialLayer(art: Buffer, style: "navy" | "silver", zoom: number, dx: number, dy: number) {
  const meta = await sharp(art).metadata();
  const w = meta.width ?? N;
  const h = meta.height ?? N;
  const side = Math.min(w, h) / Math.max(1, zoom);
  const left = Math.round(Math.max(0, Math.min(w - side, w / 2 + (dx * (w - side)) / 2 - side / 2)));
  const top = Math.round(Math.max(0, Math.min(h - side, h / 2 + (dy * (h - side)) / 2 - side / 2)));
  const circle = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}"><circle cx="${N / 2}" cy="${N / 2}" r="${N / 2 - 1}" fill="#fff"/></svg>`);
  return sharp(art)
    .rotate()
    .extract({ left, top, width: Math.round(side), height: Math.round(side) })
    .resize(N, N)
    .ensureAlpha()
    .composite([{ input: overlaySvg(style) }, { input: circle, blend: "dest-in" }])
    .raw()
    .toBuffer({ resolveWithObject: true });
}

/** Renders the mockup and returns a 2000×2000 JPEG. */
export async function renderMockup(art: Buffer, model: BaseModel, crop: { zoom?: number; dx?: number; dy?: number } = {}) {
  const m = MODELS[model];
  const photo = await readFile(path.join(ASSETS, m.photo));
  const pMeta = await sharp(photo).metadata();
  const k = 1800 / (pMeta.height ?? 1800);
  const baseW = Math.round((pMeta.width ?? 1000) * k);
  const base = await sharp(photo).resize(baseW, 1800, { kernel: "lanczos3" }).sharpen({ sigma: 1 }).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const layer = await dialLayer(art, m.hands, crop.zoom ?? 1, crop.dx ?? 0, crop.dy ?? 0);

  // Map from the layer's unit circle onto the photo's dial ellipse, turned so 12 o'clock matches.
  const [ca, sa] = [Math.cos(m.ang), Math.sin(m.ang)];
  const upLen = Math.hypot(m.up[0], m.up[1]);
  const q = [(ca * m.up[0] + sa * m.up[1]) / upLen, (-sa * m.up[0] + ca * m.up[1]) / upLen];
  let w = [q[0]! / m.a, q[1]! / m.b];
  const wl = Math.hypot(w[0]!, w[1]!);
  w = [w[0]! / wl, w[1]! / wl];
  const [st, ct] = [w[0]!, -w[1]!];
  const g = k * (m.grow ?? 1);
  // M = R · D · Rt · g
  const RD = [
    [ca * m.a, -sa * m.b],
    [sa * m.a, ca * m.b],
  ];
  const M = [
    [(RD[0]![0]! * ct + RD[0]![1]! * st) * g, (-RD[0]![0]! * st + RD[0]![1]! * ct) * g],
    [(RD[1]![0]! * ct + RD[1]![1]! * st) * g, (-RD[1]![0]! * st + RD[1]![1]! * ct) * g],
  ];
  const det = M[0]![0]! * M[1]![1]! - M[0]![1]! * M[1]![0]!;
  const inv = [
    [M[1]![1]! / det, -M[0]![1]! / det],
    [-M[1]![0]! / det, M[0]![0]! / det],
  ];
  const cx = m.c[0] * k;
  const cy = m.c[1] * k;
  const reach = Math.ceil(Math.max(Math.hypot(M[0]![0]!, M[1]![0]!), Math.hypot(M[0]![1]!, M[1]![1]!)) + 2);

  // Optional clip to the measured dial outline.
  let clip: Buffer | null = null;
  if (m.clip) {
    const hull = JSON.parse(await readFile(path.join(ASSETS, m.clip), "utf8")) as [number, number][];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${baseW}" height="1800"><polygon points="${hull.map(([x, y]) => `${(x * k).toFixed(1)},${(y * k).toFixed(1)}`).join(" ")}" fill="#fff"/></svg>`;
    clip = await sharp(Buffer.from(svg)).dilate(1).extractChannel(0).raw().toBuffer();
  }

  const out = base.data;
  const L = layer.data;
  const S = N / 2;
  for (let y = Math.max(0, Math.floor(cy - reach)); y < Math.min(1800, Math.ceil(cy + reach)); y++) {
    for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(baseW, Math.ceil(cx + reach)); x++) {
      const px = x + 0.5 - cx;
      const py = y + 0.5 - cy;
      const u = (inv[0]![0]! * px + inv[0]![1]! * py) * S + S - 0.5;
      const v = (inv[1]![0]! * px + inv[1]![1]! * py) * S + S - 0.5;
      if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) continue;
      // Bilinear sample of the dial layer.
      const x0 = Math.floor(u);
      const y0 = Math.floor(v);
      const fx = u - x0;
      const fy = v - y0;
      const i00 = (y0 * N + x0) * 4;
      const i10 = i00 + 4;
      const i01 = i00 + N * 4;
      const i11 = i01 + 4;
      const wa = (1 - fx) * (1 - fy);
      const wb = fx * (1 - fy);
      const wc = (1 - fx) * fy;
      const wd = fx * fy;
      let alpha = (L[i00 + 3]! * wa + L[i10 + 3]! * wb + L[i01 + 3]! * wc + L[i11 + 3]! * wd) / 255;
      if (clip) alpha *= clip[y * baseW + x]! / 255;
      if (alpha <= 0) continue;
      const o = (y * baseW + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const val = L[i00 + ch]! * wa + L[i10 + ch]! * wb + L[i01 + ch]! * wc + L[i11 + ch]! * wd;
        out[o + ch] = Math.round(out[o + ch]! * (1 - alpha) + val * alpha);
      }
    }
  }

  const watch = await sharp(out, { raw: { width: baseW, height: 1800, channels: 4 } }).removeAlpha().png().toBuffer();
  // Photo backgrounds are white; product photos sit on #F9F9F9.
  return sharp({ create: { width: OUT, height: OUT, channels: 3, background: "#ffffff" } })
    .composite([{ input: watch, left: Math.round((OUT - baseW) / 2), top: Math.round((OUT - 1800) / 2) }])
    .linear(249 / 255, 0)
    .jpeg({ quality: 82, progressive: true, mozjpeg: true })
    .toBuffer();
}
