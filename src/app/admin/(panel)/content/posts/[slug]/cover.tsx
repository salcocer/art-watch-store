"use client";

import { ImageUpload } from "@/components/admin/image-upload";
import { setCover } from "../../actions";

export function CoverEditor({ slug, cover }: { slug: string; cover: string | null }) {
  return (
    <div className="a-stack">
      {/* eslint-disable-next-line @next/next/no-img-element -- uploaded cover */}
      {cover ? <img src={cover} alt="" style={{ width: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 6 }} /> : <p className="a-muted">Sin portada: se dibuja una ilustración.</p>}
      <ImageUpload purpose="blog" action={setCover} fields={{ slug }} label={cover ? "Cambiar portada" : "Subir portada (1600 × 900)"} />
    </div>
  );
}
