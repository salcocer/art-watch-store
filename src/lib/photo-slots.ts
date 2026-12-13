/** The five standard photos every product should have, in the order the shop shows them. */
export const PHOTO_SLOTS = [
  { key: "carousel", label: "1. Foto para el carrusel", hint: "La foto principal: sale en listados, carruseles y búsquedas." },
  { key: "watch", label: "2. Foto del reloj", hint: "El reloj completo, de frente." },
  { key: "background", label: "3. Imagen de fondo", hint: "La ilustración que lleva la esfera." },
  { key: "wrist", label: "4. En la muñeca", hint: "Enseña el tamaño real." },
  { key: "wrist2", label: "5. En la muñeca (otro ángulo)", hint: "De lado o en un ambiente: caja y correa." },
] as const;

export type PhotoSlot = (typeof PHOTO_SLOTS)[number]["key"];

export const isPhotoSlot = (v: string): v is PhotoSlot => PHOTO_SLOTS.some((s) => s.key === v);

/** Standard photos first, in slot order; any other photos after them, in their own order. */
export function sortPhotos<T extends { slot?: string }>(photos: T[]): T[] {
  const rank = (p: T) => {
    const i = PHOTO_SLOTS.findIndex((s) => s.key === p.slot);
    return i < 0 ? PHOTO_SLOTS.length : i;
  };
  return photos.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i).map((x) => x.p);
}
