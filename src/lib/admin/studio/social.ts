// Social media content for one watch, from the photos on its product page: two
// reels (1080 × 1920), a six-image carousel (1080 × 1350) and the post texts.
// The scenes follow the templates the shop has been posting.

import { blur, canvas, clamp, loadImage, resize, toBlob } from "./canvas";
import { FPS, recordVideo, videoSupport } from "./video";
import { zip } from "./zip";

export const SONGS = [
  { file: "1-alegre", label: "Alegre" },
  { file: "2-lenta", label: "Lenta" },
  { file: "3-con-ritmo", label: "Con ritmo" },
  { file: "4-nocturna", label: "Nocturna" },
  { file: "5-acustica", label: "Acústica" },
];

export type SocialWatch = {
  slug: string;
  name: string;
  price: string;
  strap: string;
  steel: boolean;
  photos: { watch: string; background: string; wrist: string; wrist2: string };
  /** First lines on screen in each reel. */
  hook: string;
  closeUp: string;
  /** Index into SONGS for the first reel; the second takes the next one. */
  song: number;
};

const W = 1080;
const H = 1920;
const CREAM = "#f7f3e8";

const soft = (t: number) => {
  const k = clamp(t);
  return k * k * (3 - 2 * k);
};

async function loadFonts() {
  const faces = [
    new FontFace("EstudioJost", "url(/estudio/fonts/Jost.ttf)", { weight: "100 900" }),
    new FontFace("EstudioMichroma", "url(/estudio/fonts/Michroma.ttf)"),
  ];
  for (const f of faces) document.fonts.add(await f.load());
}

/** Draws `img` filling a w × h box at (x, y), zoomed around a relative centre without leaving the image. */
function cover(g: CanvasRenderingContext2D, img: ImageBitmap | HTMLCanvasElement, zoom = 1, cx = 0.5, cy = 0.5, x = 0, y = 0, w = W, h = H) {
  const scale = Math.max(w / img.width, h / img.height) * zoom;
  const cw = w / scale;
  const ch = h / scale;
  g.drawImage(img, clamp(cx * img.width - cw / 2, 0, img.width - cw), clamp(cy * img.height - ch / 2, 0, img.height - ch), cw, ch, x, y, w, h);
}

/** Centred text with a soft double shadow, wrapped to the canvas width. */
function text(g: CanvasRenderingContext2D, value: string, y: number, size = 72, alpha = 1, weight = 500, brand = false) {
  if (alpha <= 0 || !value) return;
  g.save();
  g.font = brand ? `${size}px EstudioMichroma` : `${weight} ${size}px EstudioJost`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const lines: string[] = [];
  let line = "";
  for (const word of value.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (line && g.measureText(next).width > g.canvas.width - 160) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  lines.push(line);
  const step = size * 1.3;
  g.globalAlpha = Math.min(1, alpha);
  g.fillStyle = CREAM;
  g.shadowColor = "rgba(0,0,0,0.75)";
  g.shadowBlur = 22;
  lines.forEach((l, i) => {
    const ly = y + (i - (lines.length - 1) / 2) * step;
    g.fillText(l, g.canvas.width / 2, ly);
    g.fillText(l, g.canvas.width / 2, ly);
  });
  g.restore();
}

type Scene = { seconds: number; draw: (g: CanvasRenderingContext2D, t: number) => void };

/** Draws frame `n` of the scenes, with a short cross-fade between them. */
function player(g: CanvasRenderingContext2D, scenes: Scene[]) {
  const starts: number[] = [];
  let total = 0;
  for (const s of scenes) {
    starts.push(total);
    total += Math.round(s.seconds * FPS);
  }
  const [last, lg] = canvas(W, H);
  let holding = -1;
  return {
    frames: total,
    draw(n: number) {
      let i = scenes.length - 1;
      while (starts[i]! > n) i--;
      const t = (n - starts[i]!) / FPS;
      scenes[i]!.draw(g, t);
      if (i > 0 && t < 0.35) {
        if (holding !== i) {
          scenes[i - 1]!.draw(lg, scenes[i - 1]!.seconds);
          holding = i;
        }
        g.save();
        g.globalAlpha = 1 - t / 0.35;
        g.drawImage(last, 0, 0);
        g.restore();
      }
    },
  };
}

async function prepare(w: SocialWatch) {
  await loadFonts();
  const [detail, art, wrist, wrist2] = await Promise.all([w.photos.watch, w.photos.background, w.photos.wrist, w.photos.wrist2].map(loadImage));
  // Brand backdrop: the artwork blurred and tinted with its own average colour, darkened.
  const average = resize(art!, 1, 1).getContext("2d")!.getImageData(0, 0, 1, 1).data;
  const backdrop = (width: number, height: number) => {
    const [c, g] = canvas(width, height);
    cover(g, art!, 1, 0.5, 0.5, 0, 0, width, height);
    g.drawImage(blur(c, 18), 0, 0);
    g.globalAlpha = 0.72;
    g.fillStyle = `rgb(${average[0]! * 0.25},${average[1]! * 0.25},${average[2]! * 0.25})`;
    g.fillRect(0, 0, width, height);
    g.globalAlpha = 1;
    return c;
  };
  // Where the dial is in the close-up photo (fractions of its width).
  const dial = w.steel ? { x: 0.482, y: 0.484, r: 0.39 } : { x: 0.485, y: 0.488, r: 0.4 };
  return { detail: detail!, art: art!, wrist: wrist!, wrist2: wrist2!, tall: backdrop(W, H), wide: backdrop(W, 1350), dial };
}
type Kit = Awaited<ReturnType<typeof prepare>>;

/** The square close-up whole, over the backdrop. */
function card(g: CanvasRenderingContext2D, kit: Kit, zoom: number, cx = 0.5, cy = 0.5) {
  g.drawImage(kit.tall, 0, 0);
  cover(g, kit.detail, zoom, cx, cy, 0, 420, W, W);
}

function ending(w: SocialWatch, kit: Kit): Scene {
  return {
    seconds: 2.4,
    draw(g, t) {
      g.drawImage(kit.tall, 0, 0);
      const a = soft(t / 0.5);
      text(g, "NANUDI", 620, 80, a, 500, true);
      text(g, w.name, 880, 130, a, 600);
      text(g, w.price, 1030, 80, a, 400);
      text(g, "nanudi.es", 1250, 70, a, 600);
    },
  };
}

/** The artwork turns into the watch's dial. */
function artToWatch(w: SocialWatch, kit: Kit): Scene[] {
  const { x: ex, y: ey, r: er } = kit.dial;
  return [
    {
      seconds: 2.2,
      draw(g, t) {
        cover(g, kit.art, 1 + 0.04 * t);
        text(g, w.hook, 420, 82, soft(t / 0.4), 600);
      },
    },
    {
      seconds: 3,
      draw(g, t) {
        const k = soft(t / 1.8);
        card(g, kit, 1);
        const fade = 1 - soft((t - 1.8) / 0.6);
        if (fade <= 0) return;
        // A circle shrinks from the whole screen down to the dial.
        const cx = W / 2 + (ex * W - W / 2) * k;
        const cy = H / 2 + (420 + ey * W - H / 2) * k;
        const r = 1110 + (er * W - 1110) * k;
        g.save();
        g.globalAlpha = fade;
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.clip();
        g.fillStyle = "#000";
        g.fillRect(0, 0, W, H);
        cover(g, kit.art, 1, 0.5, 0.5, cx - r, cy - r, r * 2, r * 2);
        g.restore();
      },
    },
    {
      seconds: 2.8,
      draw(g, t) {
        cover(g, kit.wrist, 1 + 0.03 * t);
        text(g, "Ahora se lleva puesta", 1500, 72, soft(t / 0.4));
      },
    },
    ending(w, kit),
  ];
}

/** Close-ups of the dial, the hands and the case. */
function closeUps(w: SocialWatch, kit: Kit): Scene[] {
  const { x: ex, y: ey } = kit.dial;
  const pass = (z0: number, z1: number, p0: [number, number], p1: [number, number], label: string, seconds: number): Scene => ({
    seconds,
    draw(g, t) {
      const k = soft(t / seconds);
      cover(g, kit.detail, z0 + (z1 - z0) * k, p0[0] + (p1[0] - p0[0]) * k, p0[1] + (p1[1] - p0[1]) * k);
      text(g, label, 1480, 72, soft(t / 0.4));
    },
  });
  return [
    pass(1.5, 1.35, [0.28, 0.32], [0.45, 0.45], w.closeUp, 2.6),
    pass(1.7, 1.7, [ex, ey], [ex + 0.06, ey - 0.03], "Las agujas", 2.2),
    pass(1.4, 1.4, [0.72, 0.4], [0.72, 0.58], "La caja y la corona", 2.2),
    {
      seconds: 2.4,
      draw(g, t) {
        card(g, kit, 1.12 - 0.12 * soft(t / 1.5), ex, ey);
        text(g, w.name, 300, 110, soft(t / 0.4), 600);
      },
    },
    ending(w, kit),
  ];
}

async function carousel(w: SocialWatch, kit: Kit) {
  const slide = (draw: (g: CanvasRenderingContext2D) => void) => {
    const [c, g] = canvas(W, 1350);
    draw(g);
    return toBlob(c, "image/jpeg", 0.92);
  };
  const photo = (img: ImageBitmap, caption: string) =>
    slide((g) => {
      cover(g, img, 1, 0.5, 0.5, 0, 0, W, 1350);
      text(g, caption, 1250, 64, 1, 600);
    });
  return Promise.all([
    slide((g) => {
      g.fillStyle = "#121214";
      g.fillRect(0, 0, W, 1350);
      cover(g, kit.detail, 1, 0.5, 0.5, 90, 230, 900, 900);
      text(g, w.hook, 120, 58, 1, 600);
      text(g, w.name, 1230, 100, 1, 600);
    }),
    slide((g) => {
      g.drawImage(kit.wide, 0, 0);
      cover(g, kit.detail, 1.35, kit.dial.x, kit.dial.y, 0, 0, W, W);
      text(g, "De cerca", 1215, 84, 1, 600);
    }),
    photo(kit.wrist, `${w.name}, puesto`),
    photo(kit.wrist2, "Con cualquier plan"),
    slide((g) => {
      cover(g, kit.art, 1, 0.5, 0.5, 0, 0, W, 1350);
      text(g, "La imagen de la esfera", 1250, 56, 1, 600);
    }),
    slide((g) => {
      g.drawImage(kit.wide, 0, 0);
      text(g, "NANUDI", 280, 80, 1, 500, true);
      text(g, w.name, 560, 130, 1, 600);
      text(g, w.price, 720, 80, 1, 400);
      text(g, "Envío gratis a España y la UE", 1070, 46);
      text(g, "nanudi.es", 1190, 76, 1, 600);
    }),
  ]);
}

export function postCaptions(w: SocialWatch) {
  const tag = `#${w.slug.replace(/[^a-z0-9]/g, "")}`;
  const line = `${w.name}, ${w.price}, ${w.strap}.`;
  // Facebook takes the Instagram text, with the address instead of «enlace en la bio».
  const both = (instagram: string, tiktok: string) => ({ instagram, tiktok, facebook: instagram.replace(/enlace en la bio\./i, "Cómpralo en nanudi.es") });
  return {
    reel1: both(
      `${w.hook}. Ahora da la hora. ✨\n${line}\n¿Quién de tus amigos se lo pondría? Etiquétalo 👇\nEnlace en la bio.\n#nanudi #relojes #relojesoriginales ${tag}`,
      `${w.hook} ✨ Mira en qué acaba.\n#nanudi #relojes ${tag}`,
    ),
    reel2: both(
      `${w.name}, de cerca. 🔎\n${line}\n¿A qué hora te lo pondrías? 👇\nEnlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo ${tag}`,
      `${w.name}, de cerca 🔎 ¿Te lo pondrías?\n#nanudi #relojes #estilo`,
    ),
    carousel: both(
      `${w.hook}. 👉\nDesliza para verlo puesto.\n${line}\nEnvío gratis a España y la UE. Enlace en la bio.\n#nanudi #relojes #relojesoriginales #estilo ${tag}`,
      `${w.hook} 👉 ${w.name}, ${w.price}.\n#nanudi #relojes #estilo`,
    ),
  };
}

export function postTexts(w: SocialWatch) {
  const c = postCaptions(w);
  const block = (title: string, t: { instagram: string; tiktok: string; facebook: string }) => [title, "", "Instagram", t.instagram, "", "TikTok", t.tiktok, "", "Facebook", t.facebook, ""];
  return [
    ...block("REEL 1 · La imagen se convierte en reloj", c.reel1),
    ...block("REEL 2 · De cerca", c.reel2),
    ...block("CARRUSEL", c.carousel),
    "AL SUBIRLO",
    "- En los reels, elige la imagen «portada» como portada.",
    "- Sube las imágenes del carrusel en orden, del 1 al 6.",
    `- Comprueba que el precio sigue igual en la web: ${w.price}.`,
    "- Activa la etiqueta de contenido creado con IA.",
    "",
  ].join("\n");
}

export type Piece = {
  kind: "reel" | "carousel";
  title: string;
  media: Blob[];
  cover?: Blob;
  coverMs?: number;
  captions: { instagram: string; tiktok: string; facebook: string };
};

/** Everything in one ZIP. Where the browser can't make H.264 video, the rest still comes. */
export async function makeSocial(w: SocialWatch, onStep: (text: string) => void) {
  onStep("Cargando las fotos…");
  const kit = await prepare(w);
  onStep("Carrusel…");
  const files: { name: string; data: Blob | string }[] = [];
  (await carousel(w, kit)).forEach((data, i) => files.push({ name: `carrusel/carrusel-${i + 1}.jpg`, data }));
  files.push({ name: "textos.txt", data: postTexts(w) });

  const [c, g] = canvas(W, H);
  const video = await videoSupport(W, H);
  const reels = [
    { name: "reel-1", title: "Reel 1 · La imagen se convierte en reloj", scenes: artToWatch(w, kit), cover: 1 },
    { name: "reel-2", title: "Reel 2 · De cerca", scenes: closeUps(w, kit), cover: 8 },
  ];
  const captions = postCaptions(w);
  const carouselImages = files.filter((f) => f.name.startsWith("carrusel/")).map((f) => f.data as Blob);
  // What gets kept with the product, ready to schedule.
  const pieces: Piece[] = [{ kind: "carousel", title: "Carrusel", media: carouselImages, captions: captions.carousel }];
  if (video)
    for (const [i, reel] of reels.entries()) {
      const p = player(g, reel.scenes);
      const song = SONGS[(w.song + i) % SONGS.length]!.file;
      const mp4 = await recordVideo(c, p.frames, p.draw, `/estudio/musica/${song}.mp3`, (part) => onStep(`Reel ${i + 1} de 2: ${Math.round(part * 100)} %`));
      files.push({ name: `${reel.name}.mp4`, data: mp4 });
      p.draw(reel.cover * FPS);
      const cover = await toBlob(c, "image/jpeg", 0.92);
      files.push({ name: `${reel.name}-portada.jpg`, data: cover });
      pieces.push({ kind: "reel", title: reel.title, media: [mp4], cover, coverMs: reel.cover * 1000, captions: i ? captions.reel2 : captions.reel1 });
    }
  onStep("Preparando el zip…");
  return { zip: await zip(files), video, pieces };
}
