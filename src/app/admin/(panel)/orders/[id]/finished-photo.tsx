"use client";

import { ImageUpload } from "@/components/admin/image-upload";
import { setFinishedPhoto } from "../actions";

export function FinishedPhoto({ orderId, photo }: { orderId: number; photo: string | null }) {
  return (
    <div className="a-field">
      <span>Foto del reloj terminado</span>
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element -- uploaded photo, any origin
        <img src={photo} alt="Reloj terminado" style={{ width: 160, borderRadius: 6, border: "1px solid var(--a-line)" }} />
      )}
      <ImageUpload purpose="finished" action={setFinishedPhoto} fields={{ id: orderId }} label={photo ? "Cambiar foto" : "Hacer o subir foto"} />
    </div>
  );
}
