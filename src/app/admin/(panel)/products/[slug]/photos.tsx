"use client";

import { useState } from "react";
import { ImageUpload, uploadImage } from "@/components/admin/image-upload";
import type { Photo } from "@/db/schema";
import { addPhoto, photoOp } from "../actions";

function Op({ slug, index, op, label }: { slug: string; index: number; op: string; label: string }) {
  return (
    <form action={photoOp}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="index" value={index} />
      <input type="hidden" name="op" value={op} />
      <button className="a-btn a-btn-sm" title={label} aria-label={label}>
        {op === "left" ? "←" : op === "right" ? "→" : op === "first" ? "★" : "✕"}
      </button>
    </form>
  );
}

/** Product photos: upload, reorder (★ = main photo), remove, describe. */
export function PhotoManager({ slug, photos }: { slug: string; photos: Photo[] }) {
  return (
    <div className="a-stack">
      {photos.length === 0 ? (
        <p className="a-muted">Sin fotos: la tienda muestra el dibujo provisional.</p>
      ) : (
        <div className="a-photos">
          {photos.map((p, i) => (
            <div key={`${p.url}-${i}`} className="a-photo">
              {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo */}
              <img src={p.url} alt={p.alt?.es ?? ""} />
              <div className="a-photo-actions">
                {i > 0 && <Op slug={slug} index={i} op="first" label="Hacer principal" />}
                {i > 0 && <Op slug={slug} index={i} op="left" label="Mover a la izquierda" />}
                {i < photos.length - 1 && <Op slug={slug} index={i} op="right" label="Mover a la derecha" />}
                <Op slug={slug} index={i} op="remove" label="Quitar" />
              </div>
              <form action={photoOp} className="a-form" style={{ gap: 4 }}>
                <input type="hidden" name="slug" value={slug} />
                <input type="hidden" name="index" value={i} />
                <input type="hidden" name="op" value="alt" />
                <input name="alt_es" defaultValue={p.alt?.es ?? ""} placeholder="Descripción (ES)" className="a-small" />
                <input name="alt_en" defaultValue={p.alt?.en ?? ""} placeholder="Description (EN)" className="a-small" />
                <button className="a-btn-link a-small">Guardar descripción</button>
              </form>
            </div>
          ))}
        </div>
      )}
      <ImageUpload purpose="product" action={addPhoto} fields={{ slug }} label="Subir fotos" multiple />
      <p className="a-small a-muted">Se recortan en cuadrado (2000 × 2000). Desde el móvil puedes hacer la foto directamente.</p>
    </div>
  );
}

/** Makes product photos from a dial artwork placed on a base watch. */
export function MockupMaker({ slug, defaultModel }: { slug: string; defaultModel: string | null }) {
  const [art, setArt] = useState<string>("");
  const [model, setModel] = useState(defaultModel === "steel" ? "steel" : "leather");
  const [crop, setCrop] = useState({ zoom: 1, dx: 0, dy: 0 });
  const [preview, setPreview] = useState<string>("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function render(save: boolean) {
    if (!art) return;
    setBusy(save ? "Guardando…" : "Generando…");
    setError("");
    try {
      const res = await fetch("/api/admin/mockup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ art, model, ...crop, save }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.error ?? "Error");
      if (save) {
        const { url } = (await res.json()) as { url: string };
        const form = new FormData();
        form.set("slug", slug);
        form.set("url", url);
        await addPhoto(form);
      } else {
        if (preview) URL.revokeObjectURL(preview);
        setPreview(URL.createObjectURL(await res.blob()));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se ha podido generar.");
    } finally {
      setBusy("");
    }
  }

  async function pickArt(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy("Subiendo…");
    try {
      setArt(await uploadImage(file, "artwork"));
      setPreview("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido subir.");
    } finally {
      setBusy("");
    }
  }

  const slider = (key: "zoom" | "dx" | "dy", label: string, min: number, max: number) => (
    <label className="a-field">
      <span>
        {label}: {crop[key].toFixed(2)}
      </span>
      <input type="range" min={min} max={max} step={0.05} value={crop[key]} onChange={(e) => setCrop({ ...crop, [key]: Number(e.target.value) })} />
    </label>
  );

  return (
    <div className="a-stack">
      <p className="a-small a-muted">Sube la ilustración de la esfera, elige el reloj base y ajusta el encuadre. La foto resultante se añade al producto.</p>
      <div className="a-form-row">
        <label className="a-btn" style={{ width: "fit-content" }}>
          {art ? "Cambiar ilustración" : "Subir ilustración"}
          <input type="file" accept="image/*" hidden onChange={pickArt} />
        </label>
        <select value={model} onChange={(e) => setModel(e.target.value)} aria-label="Reloj base">
          <option value="leather">Piel marrón, caja fina</option>
          <option value="steel">Acero, bisel estriado</option>
        </select>
      </div>
      {art && (
        <>
          {slider("zoom", "Zoom", 1, 3)}
          {slider("dx", "Horizontal", -1, 1)}
          {slider("dy", "Vertical", -1, 1)}
          <div className="a-actions">
            <button type="button" className="a-btn" onClick={() => render(false)} disabled={Boolean(busy)}>
              Vista previa
            </button>
            <button type="button" className="a-btn a-btn-primary" onClick={() => render(true)} disabled={Boolean(busy)}>
              Añadir como foto
            </button>
            {busy && <span className="a-muted">{busy}</span>}
          </div>
        </>
      )}
      {error && <p className="a-note a-note-error">{error}</p>}
      {preview && (
        // eslint-disable-next-line @next/next/no-img-element -- local preview blob
        <img src={preview} alt="Vista previa" style={{ width: "100%", maxWidth: 420, borderRadius: 6, border: "1px solid var(--a-line)" }} />
      )}
    </div>
  );
}
