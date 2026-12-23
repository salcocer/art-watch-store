"use client";

import { useRef, useState } from "react";

/** Shrinks a photo in the browser (phones take 10 MB+ photos) to JPEG, longest side `max`. */
async function shrink(file: File, max = 2400): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b ?? file), "image/jpeg", 0.88));
  } catch {
    return file;
  }
}

export async function uploadImage(file: File, purpose: string, max?: number) {
  const body = new FormData();
  body.set("file", await shrink(file, max), "upload.jpg");
  body.set("purpose", purpose);
  const res = await fetch("/api/admin/upload", { method: "POST", body });
  const json = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !json.url) throw new Error(json.error ?? "Upload failed");
  return json.url;
}

/**
 * Pick or take a photo, upload it, then call a server action with its URL
 * (and any hidden fields). `multiple` uploads each file in turn.
 */
export function ImageUpload({
  purpose,
  action,
  fields = {},
  label = "Subir foto",
  multiple,
}: {
  purpose: string;
  action: (form: FormData) => Promise<unknown>;
  fields?: Record<string, string | number>;
  label?: string;
  multiple?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onChange(e: React.ChangeEvent<HTMLInputElement>) {
    const list = Array.from(e.target.files ?? []);
    if (!list.length) return;
    setBusy(true);
    setError("");
    try {
      for (const file of list) {
        const url = await uploadImage(file, purpose);
        const form = new FormData();
        form.set("url", url);
        for (const [k, v] of Object.entries(fields)) form.set(k, String(v));
        await action(form);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se ha podido subir la foto.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  return (
    <div className="a-field">
      <label className="a-btn" style={{ width: "fit-content" }} aria-busy={busy}>
        {busy ? "Subiendo…" : label}
        <input ref={input} type="file" accept="image/*" multiple={multiple} onChange={onChange} disabled={busy} hidden />
      </label>
      {error && <span className="a-note a-note-error">{error}</span>}
    </div>
  );
}
