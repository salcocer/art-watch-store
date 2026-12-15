import type { Dict } from "./es";

/** Applies text edited in Admin → Contenido → Textos. Only existing text can be overridden. */
export function withOverrides(dict: Dict, overrides: Record<string, string>): Dict {
  const keys = Object.keys(overrides);
  if (!keys.length) return dict;
  const copy = structuredClone(dict) as unknown as Record<string, unknown>;
  for (const key of keys) {
    const path = key.split(".");
    let node: Record<string, unknown> | undefined = copy;
    for (const part of path.slice(0, -1)) node = node?.[part] as Record<string, unknown> | undefined;
    const last = path.at(-1)!;
    if (node && typeof node[last] === "string") node[last] = overrides[key];
  }
  return copy as unknown as Dict;
}
