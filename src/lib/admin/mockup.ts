import steelDial from "../../../assets/mockups/steel-dial.json";

// Puts a dial artwork into a base watch photo and draws hands over it, for
// product photos before the real watch is photographed. Runs in the admin's
// browser (<canvas>); the base photos come from /api/admin/mockup-base/<file>,
// for signed-in admins only. The dial outline of each base photo was measured
// once (assets/mockups).

export type BaseModel = "leather" | "steel";

const OUT = 2000;
const N = 1600;

const MODELS: Record<BaseModel, { photo: string; c: [number, number]; ang: number; a: number; b: number; up: [number, number]; hands: "navy" | "silver"; grow?: number; clip?: [number, number][] }> = {
  leather: { photo: "leather.jpg", c: [192, 348], ang: 0, a: 170.5, b: 169, up: [0, -1], hands: "navy" },
  steel: { photo: "steel.jpg", c: [221.1, 438.3], ang: (114.9 * Math.PI) / 180, a: 216.5, b: 197, up: [18, -192], hands: "silver", grow: 1.11, clip: steelDial as [number, number][] },
};

export const BASE_MODELS: { value: BaseModel; label: string }[] = [
  { value: "leather", label: "Piel marrón, caja fina" },
  { value: "steel", label: "Acero, bisel estriado" },
];

export const MOCKUP_PHOTOS = Object.values(MODELS).map((m) => m.photo);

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
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${N}" height="${N}">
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
</svg>`;
}

/* ───────────── Browser only ───────────── */

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  return [c, g] as const;
}

/** A photo, turned upright (EXIF). The URL must be same-origin, or the canvas can't be read. */
async function loadPhoto(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error("No se ha podido cargar la imagen.");
  return createImageBitmap(await res.blob(), { imageOrientation: "from-image" });
}

async function loadSvg(svg: string) {
  const img = new Image();
  img.src = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  await img.decode();
  return img;
}

/** The artwork cropped square (zoom ≥ 1 crops in; dx, dy shift it, −1..1), with hands, as a round dial. */
async function dialLayer(art: ImageBitmap, style: "navy" | "silver", zoom: number, dx: number, dy: number) {
  const { width: w, height: h } = art;
  const side = Math.min(w, h) / Math.max(1, zoom);
  const left = Math.max(0, Math.min(w - side, w / 2 + (dx * (w - side)) / 2 - side / 2));
  const top = Math.max(0, Math.min(h - side, h / 2 + (dy * (h - side)) / 2 - side / 2));
  const [, g] = canvas(N, N);
  g.drawImage(art, left, top, side, side, 0, 0, N, N);
  g.drawImage(await loadSvg(overlaySvg(style)), 0, 0);
  g.globalCompositeOperation = "destination-in";
  g.beginPath();
  g.arc(N / 2, N / 2, N / 2 - 1, 0, Math.PI * 2);
  g.fill();
  return g.getImageData(0, 0, N, N).data;
}

/** Renders the mockup from an artwork URL (same-origin) and returns a 2000×2000 JPEG. */
export async function renderMockup(artUrl: string, model: BaseModel, crop: { zoom?: number; dx?: number; dy?: number } = {}): Promise<Blob> {
  const m = MODELS[model];
  const [photo, art] = await Promise.all([loadPhoto(`/api/admin/mockup-base/${m.photo}`), loadPhoto(artUrl)]);
  const k = 1800 / photo.height;
  const baseW = Math.round(photo.width * k);
  const [baseCanvas, bg] = canvas(baseW, 1800);
  bg.drawImage(photo, 0, 0, baseW, 1800);
  const base = bg.getImageData(0, 0, baseW, 1800);
  const L = await dialLayer(art, m.hands, crop.zoom ?? 1, crop.dx ?? 0, crop.dy ?? 0);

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

  // Optional clip to the measured dial outline (filled, grown by a pixel).
  let clip: Uint8ClampedArray | null = null;
  if (m.clip) {
    const [, cg] = canvas(baseW, 1800);
    cg.beginPath();
    m.clip.forEach(([x, y], i) => (i ? cg.lineTo(x * k, y * k) : cg.moveTo(x * k, y * k)));
    cg.closePath();
    cg.fillStyle = cg.strokeStyle = "#fff";
    cg.lineWidth = 2;
    cg.fill();
    cg.stroke();
    clip = cg.getImageData(0, 0, baseW, 1800).data;
  }

  const out = base.data;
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
      if (clip) alpha *= clip[(y * baseW + x) * 4]! / 255;
      if (alpha <= 0) continue;
      const o = (y * baseW + x) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const val = L[i00 + ch]! * wa + L[i10 + ch]! * wb + L[i01 + ch]! * wc + L[i11 + ch]! * wd;
        out[o + ch] = Math.round(out[o + ch]! * (1 - alpha) + val * alpha);
      }
    }
  }
  bg.putImageData(base, 0, 0);

  // Photo backgrounds are white; product photos sit on #F9F9F9.
  const [result, rg] = canvas(OUT, OUT);
  rg.fillStyle = "#fff";
  rg.fillRect(0, 0, OUT, OUT);
  rg.drawImage(baseCanvas, Math.round((OUT - baseW) / 2), Math.round((OUT - 1800) / 2));
  const pixels = rg.getImageData(0, 0, OUT, OUT);
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = (pixels.data[i]! * 249) / 255;
    pixels.data[i + 1] = (pixels.data[i + 1]! * 249) / 255;
    pixels.data[i + 2] = (pixels.data[i + 2]! * 249) / 255;
  }
  rg.putImageData(pixels, 0, 0);
  return new Promise((resolve, reject) => result.toBlob((b) => (b ? resolve(b) : reject(new Error("No se ha podido generar."))), "image/jpeg", 0.82));
}
