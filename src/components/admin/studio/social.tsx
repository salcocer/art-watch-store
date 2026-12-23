"use client";

// «Crear contenido para redes»: two reels, a carousel and the post texts for one
// watch, made in the browser from its photos and downloaded as a ZIP.

import Link from "next/link";
import { useState } from "react";
import { saveContent } from "@/app/admin/(panel)/social/actions";
import { uploadSocialSet } from "@/components/admin/studio/upload";

export type SocialSource = {
  slug: string;
  name: string;
  price: string;
  strap: string;
  steel: boolean;
  photos: Partial<Record<"watch" | "background" | "wrist" | "wrist2", string>>;
};

const SONGS = ["Alegre", "Lenta", "Con ritmo", "Nocturna", "Acústica"];

export function SocialStudio({ watch }: { watch: SocialSource }) {
  const [hook, setHook] = useState("Esto era solo una imagen");
  const [closeUp, setCloseUp] = useState("Míralo de cerca");
  const [song, setSong] = useState(0);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ url: string; video: boolean } | null>(null);
  const [saved, setSaved] = useState(false);
  const { photos } = watch;
  const complete = photos.watch && photos.background && photos.wrist && photos.wrist2;

  async function make() {
    setError("");
    setResult(null);
    setSaved(false);
    setBusy("Preparando…");
    try {
      const { makeSocial } = await import("@/lib/admin/studio/social");
      const made = await makeSocial({ ...watch, photos: photos as Required<typeof photos>, hook, closeUp, song }, setBusy);
      setResult({ url: URL.createObjectURL(made.zip), video: made.video });
      const items = await uploadSocialSet(made.pieces, setBusy);
      const answer = await saveContent(watch.slug, items);
      if (answer?.error) throw new Error(answer.error);
      setSaved(true);
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "No se ha podido crear el contenido.");
    } finally {
      setBusy("");
    }
  }

  if (!complete) return <p className="a-small a-muted">Para crear el contenido, el reloj necesita las fotos 2 (reloj), 3 (fondo), 4 y 5 (muñeca).</p>;
  return (
    <div className="a-stack">
      <p className="a-small a-muted">
        Dos reels con música, un carrusel de 6 imágenes y los textos para Instagram, TikTok y Facebook, con el nombre «{watch.name}» y el precio {watch.price}. Se guarda en la
        ficha del producto, listo para programar. Se crea en este ordenador y tarda un par de minutos: deja la pestaña a la vista.
      </p>
      <div className="a-form-row">
        <label className="a-field">
          <span>Frase inicial del reel 1</span>
          <input value={hook} onChange={(e) => setHook(e.target.value)} />
        </label>
        <label className="a-field">
          <span>Frase inicial del reel 2</span>
          <input value={closeUp} onChange={(e) => setCloseUp(e.target.value)} />
        </label>
        <label className="a-field">
          <span>Música</span>
          <select value={song} onChange={(e) => setSong(Number(e.target.value))}>
            {SONGS.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="a-actions">
        <button type="button" className="a-btn a-btn-primary" onClick={make} disabled={Boolean(busy)}>
          Crear contenido para redes
        </button>
        {busy && <span className="a-muted">{busy}</span>}
        {result && (
          <a className="a-btn" href={result.url} download={`redes-${watch.slug}.zip`}>
            Descargar zip
          </a>
        )}
      </div>
      {saved && (
        <p className="a-note a-note-ok">
          Guardado en el producto. <Link href={`/admin/social/new?product=${watch.slug}`}>Programar en Redes</Link>
        </p>
      )}
      {result && !result.video && (
        <p className="a-note">Este navegador no puede crear vídeo MP4, así que solo hay carrusel y textos. Para los reels, usa Chrome o Edge.</p>
      )}
      {error && <p className="a-note a-note-error">{error}</p>}
    </div>
  );
}
