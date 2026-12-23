"use client";

import { ImageUpload } from "@/components/admin/image-upload";
import type { Photo } from "@/db/schema";
import { PHOTO_SLOTS } from "@/lib/photo-slots";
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
