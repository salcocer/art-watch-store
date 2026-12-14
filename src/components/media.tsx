import Image from "next/image";
import type { Art } from "@/lib/catalog";
import { SLOTS, type Slot } from "@/lib/images";
import { servedByApp } from "@/lib/uploads";
import { AccessoryArt, WatchArt } from "./watch-art";

type Variant = "product" | "scene" | "closeup" | "strap" | "storage";

interface Props {
  slot: Slot;
  /** A real photo in /public. Without it, a drawn placeholder is shown. */
  src?: string;
  alt: string;
  art: Art;
  variant?: Variant;
  /** Unique on the page, used for SVG ids. */
  id: string;
  /** Fill the parent instead of keeping the slot's shape (the parent sets the size). */
  fill?: boolean;
  sizes?: string;
  priority?: boolean;
  className?: string;
}

const showSizes = process.env.NODE_ENV === "development";

export function Media({ slot, src, alt, art, variant = "scene", id, fill, sizes = "100vw", priority, className }: Props) {
  const size = SLOTS[slot];
  const style = fill ? undefined : { aspectRatio: `${size.w} / ${size.h}` };
  const cls = `media${fill ? " media-fill" : ""}${className ? ` ${className}` : ""}`;

  if (src) {
    return (
      <div className={cls} style={style}>
        {/* Uploads served by the app (/files/…) can't go through Cloudflare's image optimiser: they're already resized JPEGs. */}
        <Image src={src} alt={alt} fill sizes={sizes} priority={priority} className="media-img" unoptimized={servedByApp(src)} />
      </div>
    );
  }

  const [hi, mid, bg] = art.colors;
  const scene =
    variant === "product" || variant === "strap" || variant === "storage"
      ? { background: "#f9f9f9" }
      : {
          background: `radial-gradient(circle at 30% 25%, ${hi}55, transparent 45%), radial-gradient(circle at 80% 80%, ${mid}66, transparent 50%), linear-gradient(135deg, ${bg}, ${mid})`,
        };

  return (
    <div className={`${cls} media-ph media-${variant}`} style={{ ...style, ...scene }} role="img" aria-label={alt}>
      {variant === "strap" || variant === "storage" ? (
        <AccessoryArt art={art} kind={variant} className="media-art" label="" />
      ) : (
        <WatchArt art={art} id={id} label="" className="media-art" />
      )}
      {variant !== "product" && variant !== "strap" && variant !== "storage" && <span className="media-plinth" />}
      {showSizes && (
        <span className="media-size" title={size.note}>
          {size.w}×{size.h}
        </span>
      )}
    </div>
  );
}
