import Link from "next/link";
import { COLLECTIONS, PRODUCTS } from "@/lib/catalog";
import { WatchArt } from "./watch-art";

// Light backgrounds get dark text so the label stays readable.
function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

export function CollectionGrid() {
  return (
    <div className="grid-collections">
      {COLLECTIONS.map((c) => {
        const count = PRODUCTS.filter((p) => p.collection === c.slug).length;
        return (
          <Link key={c.slug} href={`/shop?c=${c.slug}`} className={`tile${isLight(c.art.colors[2]) ? " tile-light" : ""}`} style={{ "--tile": c.art.colors[2] } as React.CSSProperties}>
            <WatchArt className="tile-art" art={c.art} id={`tile-${c.slug}`} label="" />
            <span className="tile-label">
              <strong>{c.name}</strong>
              <span>{count} designs</span>
            </span>
          </Link>
        );
      })}
    </div>
  );
}
