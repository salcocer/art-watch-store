"use client";

import { ImageUpload } from "@/components/admin/image-upload";
import { setBanner } from "../actions";

export function BannerEditor({ slug, banner }: { slug: string; banner: string | null }) {
  return (
    <div className="a-stack">
      {banner ? (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded banner
        <img src={banner} alt="" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 6 }} />
      ) : (
        <p className="a-muted">Sin imagen: se dibuja la ilustración provisional.</p>
      )}
      <div className="a-actions">
        <ImageUpload purpose="banner" action={setBanner} fields={{ slug }} label={banner ? "Cambiar imagen" : "Subir imagen"} />
        {banner && (
          <form action={setBanner}>
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="url" value="" />
            <button className="a-btn">Quitar</button>
          </form>
        )}
      </div>
      <p className="a-small a-muted">Mejor cuadrada (2000 × 2000): se usa como franja en la página de la colección y como cuadrado en la portada.</p>
    </div>
  );
}
