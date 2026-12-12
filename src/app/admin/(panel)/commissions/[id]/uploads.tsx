"use client";

import { ImageUpload } from "@/components/admin/image-upload";
import { addReference, addSketch } from "../actions";

export function SketchUpload({ id }: { id: number }) {
  return <ImageUpload purpose="sketch" action={addSketch} fields={{ id }} label="Subir boceto y avisar al cliente" />;
}

export function ReferenceUpload({ id }: { id: number }) {
  return <ImageUpload purpose="reference" action={addReference} fields={{ id }} label="Añadir imagen de referencia" multiple />;
}
