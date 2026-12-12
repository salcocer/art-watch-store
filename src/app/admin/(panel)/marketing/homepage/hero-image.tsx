"use client";

import { ImageUpload } from "@/components/admin/image-upload";
import { setHeroImage } from "../actions";

export function HeroImage({ index, image }: { index: number; image?: string }) {
  return (
    <div className="a-actions" style={{ alignItems: "center" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- uploaded hero */}
      {image && <img src={image} alt="" style={{ width: 120, aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 4 }} />}
      <ImageUpload purpose="hero" action={setHeroImage} fields={{ index }} label={image ? "Cambiar foto" : "Subir foto (2560 × 1440)"} />
      {image && (
        <form action={setHeroImage}>
          <input type="hidden" name="index" value={index} />
          <input type="hidden" name="url" value="" />
          <button className="a-btn a-btn-sm">Quitar</button>
        </form>
      )}
    </div>
  );
}
