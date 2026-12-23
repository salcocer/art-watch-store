"use client";

// A new watch, starting from the picture: 1) drop it and pick leather or steel,
// 2) check the filled-in details, 3) one button saves a draft with its five photos.

import Link from "next/link";
import { useState } from "react";
import { ArtworkDrop, ArtworkEditor, useArtwork } from "@/components/admin/studio/artwork";
import { SocialStudio, type SocialSource } from "@/components/admin/studio/social";
import { uploadPhotoSet } from "@/components/admin/studio/upload";
import { Card } from "@/components/admin/ui";
import { MATERIALS, type Material } from "@/lib/admin/studio/bases";
import { squareArt } from "@/lib/admin/studio/dial";
import { artColors, makePhotos } from "@/lib/admin/studio/photos";
import { baseTexts, PRICES } from "@/lib/admin/studio/texts";
import { createWatch, publishProduct } from "../actions";

export function NewWatch({ themes }: { themes: { slug: string; title: string }[] }) {
  const art = useArtwork();
  const [material, setMaterial] = useState<Material>("leather");
  const [theme, setTheme] = useState(themes.find((t) => t.slug === "anime")?.slug ?? "");
  const [name, setName] = useState("");
  const [rights, setRights] = useState("unknown");
  // Fields the owner has typed in; the rest follow the material and style.
  const [own, setOwn] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState<SocialSource | null>(null);
  const [published, setPublished] = useState(false);

  const defaults: Record<string, string> = { price: PRICES[material], ...baseTexts(theme, material) };
  const value = (key: string) => own[key] ?? defaults[key]!;
  const field = (key: string) => ({ value: value(key), onChange: (e: { target: { value: string } }) => setOwn({ ...own, [key]: e.target.value }) });

  async function create() {
    setError("");
    if (!art.image) return setError("Primero sube la imagen.");
    if (!name.trim()) return setError("Ponle un nombre al reloj.");
    const price = Number(value("price").replace(",", "."));
    if (!(price > 0)) return setError("Escribe un precio mayor que 0.");
    try {
      setBusy("Generando las fotos…");
      const photos = await makePhotos(art.image, art.crop, art.color, material, setBusy);
      const urls = await uploadPhotoSet(photos, setBusy);
      setBusy("Guardando la ficha…");
      const form = new FormData();
      const data = { name: name.trim(), theme, rights_source: rights, baseModel: material, art: artColors(squareArt(art.image, art.crop, 200)).join(",") };
      for (const [k, v] of Object.entries(data)) form.set(k, v);
      for (const k of Object.keys(defaults)) form.set(k, value(k));
      for (const [slot, url] of Object.entries(urls)) form.set(`photo_${slot}`, url);
      const made = await createWatch(form);
      if ("error" in made) return setError(made.error);
      setDone({
        slug: made.slug,
        name: name.trim(),
        price: `${price.toFixed(2).replace(".", ",")} €`,
        strap: MATERIALS[material].strap,
        steel: material === "steel",
        photos: { watch: URL.createObjectURL(photos.watch), background: URL.createObjectURL(photos.background), wrist: URL.createObjectURL(photos.wrist), wrist2: URL.createObjectURL(photos.wrist2) },
      });
    } catch (e) {
      console.error(e);
      setError(e instanceof Error ? e.message : "No se ha podido crear el reloj.");
    } finally {
      setBusy("");
    }
  }

  if (done)
    return (
      <div className="a-stack">
        <p className="a-note a-note-ok">
          {published ? `«${done.name}» ya está publicado en la tienda.` : `«${done.name}» guardado como borrador con sus 5 fotos. Nadie lo ve hasta que lo publiques.`}
        </p>
        <div className="a-shots">
          {Object.values(done.photos).map((src) => (
            // eslint-disable-next-line @next/next/no-img-element -- local preview blob
            <img key={src} src={src} alt="" />
          ))}
        </div>
        <div className="a-actions">
          {!published && (
            <button
              type="button"
              className="a-btn a-btn-primary"
              onClick={async () => {
                const form = new FormData();
                form.set("slug", done.slug);
                await publishProduct(form);
                setPublished(true);
              }}
            >
              Publicar
            </button>
          )}
          <Link className="a-btn" href={`/admin/products/${done.slug}`}>
            Ver la ficha
          </Link>
          <button type="button" className="a-btn" onClick={() => window.location.reload()}>
            Crear otro reloj
          </button>
        </div>
        <Card title="Contenido para redes">
          <SocialStudio watch={done} />
        </Card>
      </div>
    );

  return (
    <div className="a-stack">
      <Card title="1. La imagen">
        <div className="a-stack">
          <ArtworkDrop art={art} />
          {art.error && <p className="a-note a-note-error">{art.error}</p>}
          <ArtworkEditor art={art} material={material} onMaterial={setMaterial} />
        </div>
      </Card>
      {art.image && (
        <>
          <Card title="2. Los datos">
            <div className="a-form">
              <div className="a-form-row">
                <label className="a-field">
                  <span>Nombre</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Ponle nombre" />
                </label>
                <label className="a-field">
                  <span>Precio (€, IVA incluido)</span>
                  <input inputMode="decimal" {...field("price")} />
                </label>
                <label className="a-field">
                  <span>Colección</span>
                  <select value={theme} onChange={(e) => setTheme(e.target.value)}>
                    <option value="">Ninguna</option>
                    {themes.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.title}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="a-form-row">
                <label className="a-field">
                  <span>Lema (español)</span>
                  <input {...field("tagline_es")} />
                </label>
                <label className="a-field">
                  <span>Lema (inglés)</span>
                  <input {...field("tagline_en")} />
                </label>
              </div>
              <div className="a-form-row">
                <label className="a-field">
                  <span>Descripción (español)</span>
                  <textarea rows={3} {...field("description_es")} />
                </label>
                <label className="a-field">
                  <span>Descripción (inglés)</span>
                  <textarea rows={3} {...field("description_en")} />
                </label>
              </div>
              <label className="a-field">
                <span>¿De dónde sale el diseño?</span>
                <select value={rights} onChange={(e) => setRights(e.target.value)}>
                  <option value="own">Propio (lo hemos creado nosotros)</option>
                  <option value="commissioned">Encargado a un artista, con cesión de derechos</option>
                  <option value="licensed">Con licencia del propietario</option>
                  <option value="customer">Idea del cliente (encargo)</option>
                  <option value="unknown">Sin comprobar</option>
                </select>
              </label>
            </div>
          </Card>
          <div className="a-actions">
            <button type="button" className="a-btn a-btn-primary" onClick={create} disabled={Boolean(busy)}>
              Crear reloj
            </button>
            {busy && <span className="a-muted">{busy}</span>}
          </div>
          {error && <p className="a-note a-note-error">{error}</p>}
        </>
      )}
    </div>
  );
}
