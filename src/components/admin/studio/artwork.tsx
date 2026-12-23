"use client";

// The first step of the studio: the artwork, seen on the leather and the steel
// watch at once. Drag to move it, zoom with the slider or the mouse wheel.

import { useEffect, useRef, useState } from "react";
import { MATERIALS, type Material } from "@/lib/admin/studio/bases";
import { loadImage } from "@/lib/admin/studio/canvas";
import { cropBox, printDial, squareArt, warnings, watchDial, type Crop, type MarkerColor, type Warning } from "@/lib/admin/studio/dial";
import { drawPreview } from "@/lib/admin/studio/photos";

export type Artwork = ReturnType<typeof useArtwork>;

const START: Crop = { zoom: 1, x: 0.5, y: 0.5 };

export function useArtwork() {
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [crop, setCrop] = useState<Crop>(START);
  const [color, setColor] = useState<MarkerColor>("auto");
  const [error, setError] = useState("");
  async function load(source: Blob | string) {
    setError("");
    try {
      if (typeof source !== "string" && !source.type.startsWith("image/")) throw new Error();
      setImage(await loadImage(source));
      setCrop(START);
      setColor("auto");
    } catch {
      setError("No se ha podido abrir esa imagen. Prueba con un JPG o un PNG.");
    }
  }
  return { image, crop, setCrop, color, setColor, error, load };
}

export function ArtworkDrop({ art, label = "Arrastra aquí la imagen o haz clic para elegirla" }: { art: Artwork; label?: string }) {
  const [over, setOver] = useState(false);
  return (
    <label
      className={`a-drop${over ? " is-over" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const file = e.dataTransfer.files[0];
        if (file) void art.load(file);
      }}
    >
      <span>{art.image ? "Cambiar de imagen" : label}</span>
      <input
        type="file"
        accept="image/*"
        aria-label="Imagen de la esfera"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void art.load(file);
          e.target.value = "";
        }}
      />
    </label>
  );
}

export function ArtworkEditor({ art, material, onMaterial }: { art: Artwork; material: Material; onMaterial: (m: Material) => void }) {
  const { image, crop, color } = art;
  const canvases = useRef<Partial<Record<Material, HTMLCanvasElement | null>>>({});
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const small = useRef<{ from: ImageBitmap; canvas: HTMLCanvasElement | ImageBitmap; scale: number } | null>(null);
  const [notes, setNotes] = useState<Warning[]>([]);
  const [mm, setMm] = useState(38);
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (!image) return;
    let stale = false;
    const frame = requestAnimationFrame(async () => {
      // Previews work on a smaller copy of big artworks.
      if (small.current?.from !== image) {
        const scale = Math.min(1, 1400 / Math.min(image.width, image.height));
        const copy = scale < 1 ? await createImageBitmap(image, { resizeWidth: Math.round(image.width * scale), resizeHeight: Math.round(image.height * scale), resizeQuality: "high" }) : image;
        small.current = { from: image, canvas: copy, scale };
      }
      const source = small.current.canvas;
      const dial = await watchDial(source, crop, color, 640);
      if (stale) return;
      for (const m of Object.keys(MATERIALS) as Material[]) {
        const target = canvases.current[m];
        if (target) await drawPreview(target, dial, m);
      }
      setNotes(warnings(image, crop, squareArt(source, crop, 640), color));
    });
    return () => {
      stale = true;
      cancelAnimationFrame(frame);
    };
  }, [image, crop, color]);

  if (!image) return null;

  const move = (dxPx: number, dyPx: number, width: number) => {
    // Dragging the dial (about 80 % of the preview) moves the artwork with it.
    const { side } = cropBox(image, crop);
    const perPx = side / (width * 0.79);
    const half = side / 2;
    art.setCrop((c) => ({
      ...c,
      x: Math.min(image.width - half, Math.max(half, c.x * image.width - dxPx * perPx)) / image.width,
      y: Math.min(image.height - half, Math.max(half, c.y * image.height - dyPx * perPx)) / image.height,
    }));
  };

  async function download() {
    setPrinting(true);
    try {
      const png = await printDial(image!, crop, color, mm);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(png);
      a.download = `esfera-imprimir-${mm}mm.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    } finally {
      setPrinting(false);
    }
  }

  return (
    <div className="a-stack">
      <div className="a-watches">
        {(Object.keys(MATERIALS) as Material[]).map((m) => (
          <label key={m} className={`a-watch${m === material ? " is-chosen" : ""}`}>
            <canvas
              ref={(el) => {
                canvases.current[m] = el;
                // Not React's onWheel: that one can't stop the page from scrolling.
                if (el)
                  el.onwheel = (e) => {
                    e.preventDefault();
                    art.setCrop((c) => ({ ...c, zoom: Math.min(4, Math.max(1, c.zoom - e.deltaY / 800)) }));
                  };
              }}
              width={640}
              height={640}
              aria-label={`Vista previa: ${MATERIALS[m].label}`}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                drag.current = { x: e.clientX, y: e.clientY, moved: false };
              }}
              onPointerMove={(e) => {
                const d = drag.current;
                if (!d) return;
                move(e.clientX - d.x, e.clientY - d.y, e.currentTarget.clientWidth);
                drag.current = { x: e.clientX, y: e.clientY, moved: true };
              }}
              onPointerUp={() => (drag.current = null)}
            />
            <span>
              <input type="radio" name="material-choice" checked={m === material} onChange={() => onMaterial(m)} /> {MATERIALS[m].label}
            </span>
          </label>
        ))}
      </div>
      <div className="a-form-row">
        <label className="a-field">
          <span>Zoom</span>
          <input type="range" min={1} max={4} step={0.01} value={crop.zoom} onChange={(e) => art.setCrop({ ...crop, zoom: Number(e.target.value) })} />
        </label>
        <label className="a-field">
          <span>Color de marcas y letras</span>
          <select value={color} onChange={(e) => art.setColor(e.target.value as MarkerColor)}>
            <option value="auto">Automático</option>
            <option value="white">Blanco</option>
            <option value="black">Negro</option>
          </select>
        </label>
      </div>
      <p className="a-small a-muted">Arrastra sobre cualquiera de los dos relojes para mover el dibujo.</p>
      {notes.map((n) => (
        <p key={n.text} className="a-note">
          {n.text}
        </p>
      ))}
      <div className="a-actions">
        <select value={mm} onChange={(e) => setMm(Number(e.target.value))} aria-label="Diámetro de la esfera">
          <option value={34}>34 mm</option>
          <option value={38}>38 mm</option>
        </select>
        <button type="button" className="a-btn" onClick={download} disabled={printing}>
          {printing ? "Preparando…" : "Descargar esfera para imprimir"}
        </button>
      </div>
    </div>
  );
}
