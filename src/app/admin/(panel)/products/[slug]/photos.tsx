"use client";

import { useState } from "react";
import { ImageUpload, uploadImage } from "@/components/admin/image-upload";
import type { Photo } from "@/db/schema";
import { renderMockup, type BaseModel } from "@/lib/admin/mockup";
import { PHOTO_SLOTS } from "@/lib/photo-slots";
import { sameOriginUpload } from "@/lib/uploads";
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

function AltForm({ slug, index, photo }: { slug: string; index: number; photo: Photo }) {
  return (
    <form action={photoOp} className="a-form" style={{ gap: 4 }}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="index" value={index} />
      <input type="hidden" name="op" value="alt" />
      <input name="alt_es" defaultValue={photo.alt?.es ?? ""} placeholder="Descripción (ES)" className="a-small" />
      <input name="alt_en" defaultValue={photo.alt?.en ?? ""} placeholder="Description (EN)" className="a-small" />
      <button className="a-btn-link a-small">Guardar descripción</button>
    </form>
  );
}

/**
 * Product photos: the five standard photos (each optional, each with its own
 * upload), then any other photos, which can be reordered or moved into a slot.
 */
export function PhotoManager({ slug, photos }: { slug: string; photos: Photo[] }) {
  const indexed = photos.map((photo, index) => ({ photo, index }));
  const extras = indexed.filter(({ photo }) => !photo.slot || !PHOTO_SLOTS.some((s) => s.key === photo.slot));
  return (
    <div className="a-stack">
      {photos.length === 0 && <p className="a-muted">Sin fotos: la tienda muestra el dibujo provisional.</p>}
      <div className="a-slots">
        {PHOTO_SLOTS.map((slot) => {
          const found = indexed.find(({ photo }) => photo.slot === slot.key);
          return (
            <div key={slot.key} className="a-slot">
              <strong className="a-small">{slot.label}</strong>
              <span className="a-small a-muted">{slot.hint}</span>
              {found ? (
                <div className="a-photo">
                  {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo */}
                  <img src={found.photo.url} alt={found.photo.alt?.es ?? ""} />
                  <div className="a-photo-actions">
                    <ImageUpload purpose="product" action={addPhoto} fields={{ slug, slot: slot.key }} label="Cambiar" />
                    <Op slug={slug} index={found.index} op="remove" label="Quitar" />
                  </div>
                  <AltForm slug={slug} index={found.index} photo={found.photo} />
                </div>
              ) : (
                <div className="a-photo">
                  <div className="a-slot-empty">Vacía</div>
                  <ImageUpload purpose="product" action={addPhoto} fields={{ slug, slot: slot.key }} label="Subir" />
                </div>
              )}
            </div>
          );
        })}
      </div>

      {extras.length > 0 && (
        <>
          <p className="a-small">
            <strong>Otras fotos</strong> <span className="a-muted">(salen después de las cinco). Puedes pasarlas a uno de los huecos.</span>
          </p>
          <div className="a-photos">
            {extras.map(({ photo, index }, k) => (
              <div key={`${photo.url}-${index}`} className="a-photo">
                {/* eslint-disable-next-line @next/next/no-img-element -- uploaded photo */}
                <img src={photo.url} alt={photo.alt?.es ?? ""} />
                <div className="a-photo-actions">
                  {k > 0 && <Op slug={slug} index={index} op="left" label="Mover a la izquierda" />}
                  {k < extras.length - 1 && <Op slug={slug} index={index} op="right" label="Mover a la derecha" />}
                  <Op slug={slug} index={index} op="remove" label="Quitar" />
                </div>
                <form action={photoOp} className="a-form" style={{ gap: 4 }}>
                  <input type="hidden" name="slug" value={slug} />
                  <input type="hidden" name="index" value={index} />
                  <input type="hidden" name="op" value="slot" />
                  <select name="slot" defaultValue="" className="a-small" aria-label="Usar como" required>
                    <option value="" disabled>
                      Usar como…
                    </option>
                    {PHOTO_SLOTS.map((s) => (
                      <option key={s.key} value={s.key}>
                        {s.label}
                      </option>
                    ))}
                  </select>
                  <button className="a-btn-link a-small">Mover al hueco</button>
                </form>
                <AltForm slug={slug} index={index} photo={photo} />
              </div>
            ))}
          </div>
        </>
      )}
      <ImageUpload purpose="product" action={addPhoto} fields={{ slug }} label="Subir otras fotos" multiple />
      <p className="a-small a-muted">Ninguna es obligatoria. Se recortan en cuadrado (2000 × 2000). Desde el móvil puedes hacer la foto directamente.</p>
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
      // Drawn here in the browser, then uploaded like any other product photo.
      const jpeg = await renderMockup(sameOriginUpload(art), model as BaseModel, crop);
      if (save) {
        const url = await uploadImage(new File([jpeg], "mockup.jpg", { type: "image/jpeg" }), "product");
        const form = new FormData();
        form.set("slug", slug);
        form.set("url", url);
        await addPhoto(form);
      } else {
        if (preview) URL.revokeObjectURL(preview);
        setPreview(URL.createObjectURL(jpeg));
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
