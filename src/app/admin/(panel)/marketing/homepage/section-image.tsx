"use client";

import { useTransition } from "react";
import { ImageUpload } from "@/components/admin/image-upload";
import { SLOTS, type Slot } from "@/lib/images";
import { setHomeSectionImage } from "../actions";

/**
 * A section's photo: preview, upload, remove. Has no <form> of its own, so it
 * can sit inside the section's form. `path` is "forHer", "cards.0", "mosaic.3"…
 */
export function SectionImage({ path, image, slot, fallback }: { path: string; image?: string; slot: Slot; fallback?: string }) {
  const [pending, start] = useTransition();
  const size = SLOTS[slot];
  const remove = () =>
    start(async () => {
      const form = new FormData();
      form.set("path", path);
      form.set("url", "");
      await setHomeSectionImage(form);
    });
  return (
    <div className="a-field">
      <span>Foto ({size.w} × {size.h})</span>
      <div className="a-actions" style={{ alignItems: "center" }}>
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- uploaded section photo
          <img src={image} alt="" style={{ width: 140, aspectRatio: `${size.w} / ${size.h}`, objectFit: "cover", borderRadius: 4 }} />
        ) : (
          <span className="a-small a-muted">{fallback ?? "Sin foto: se ve un reloj dibujado."}</span>
        )}
        <ImageUpload purpose="banner" action={setHomeSectionImage} fields={{ path }} label={image ? "Cambiar foto" : "Subir foto"} />
        {image && (
          <button type="button" className="a-btn a-btn-sm" onClick={remove} disabled={pending}>
            {pending ? "Quitando…" : "Quitar"}
          </button>
        )}
      </div>
    </div>
  );
}
