"use client";

// New photos for a watch that already exists, from a new picture or its current one.

import { useState } from "react";
import { ArtworkDrop, ArtworkEditor, useArtwork } from "@/components/admin/studio/artwork";
import { uploadPhotoSet } from "@/components/admin/studio/upload";
import type { Material } from "@/lib/admin/studio/bases";
import { makePhotos } from "@/lib/admin/studio/photos";
import { savePhotoSet } from "../actions";

export function PhotoStudio({ slug, defaultModel, background, hasPhotos }: { slug: string; defaultModel: string | null; background?: string; hasPhotos: boolean }) {
  const art = useArtwork();
  const [material, setMaterial] = useState<Material>(defaultModel === "steel" ? "steel" : "leather");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function save() {
    if (!art.image) return;
    setConfirming(false);
    setError("");
    setSaved(false);
    try {
      setBusy("Generando las fotos…");
      const urls = await uploadPhotoSet(await makePhotos(art.image, art.crop, art.color, material, setBusy), setBusy);
      const form = new FormData();
      form.set("slug", slug);
      form.set("baseModel", material);
      for (const [slot, url] of Object.entries(urls)) form.set(`photo_${slot}`, url);
      await savePhotoSet(form);
      setSaved(true);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "No se han podido generar las fotos.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="a-stack">
      <p className="a-small a-muted">Sube la imagen de la esfera y elige cuero o acero: salen las 5 fotos y se guardan en sus huecos.</p>
      <ArtworkDrop art={art} />
      {background && !art.image && (
        <button type="button" className="a-btn-link" onClick={() => art.load(background)}>
          Usar la imagen de fondo que ya tiene este reloj
        </button>
      )}
      {art.error && <p className="a-note a-note-error">{art.error}</p>}
      <ArtworkEditor art={art} material={material} onMaterial={setMaterial} />
      {art.image &&
        (confirming ? (
          <div className="a-note a-actions">
            <span>Este reloj ya tiene fotos. ¿Sustituir las 5?</span>
            <button type="button" className="a-btn a-btn-primary" onClick={save}>
              Sí, sustituirlas
            </button>
            <button type="button" className="a-btn" onClick={() => setConfirming(false)}>
              No
            </button>
          </div>
        ) : (
          <div className="a-actions">
            <button type="button" className="a-btn a-btn-primary" onClick={() => (hasPhotos ? setConfirming(true) : save())} disabled={Boolean(busy)}>
              Generar y guardar las 5 fotos
            </button>
            {busy && <span className="a-muted">{busy}</span>}
          </div>
        ))}
      {saved && <p className="a-note a-note-ok">Las 5 fotos están guardadas.</p>}
      {error && <p className="a-note a-note-error">{error}</p>}
    </div>
  );
}
