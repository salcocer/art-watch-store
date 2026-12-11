"use client";

import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/catalog";
import { ProductThumb } from "./product-thumb";

/** Two columns of square photos on desktop; a swipeable carousel with dots on phones. */
export function ProductGallery({ product }: { product: Product }) {
  const count = product.photos?.length || (product.kind === "watch" ? 6 : 2);
  const rail = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    const onScroll = () => setActive(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="pdp-gallery">
      <div className="pdp-photos" ref={rail}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="pdp-photo">
            <ProductThumb
              product={product}
              id={`pdp-${product.slug}`}
              index={i}
              sizes="(max-width: 990px) 100vw, 33vw"
              alt={i === 0 ? product.name : ""}
            />
          </div>
        ))}
      </div>
      <div className="pdp-dots" aria-hidden="true">
        {Array.from({ length: count }, (_, i) => (
          <span key={i} className={i === active ? "is-active" : undefined} />
        ))}
      </div>
    </div>
  );
}
