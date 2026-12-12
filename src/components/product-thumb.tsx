import type { Product } from "@/lib/catalog";
import { Media } from "./media";

/** A product's main photo (or its drawn placeholder), square. */
export function ProductThumb({
  product,
  id,
  sizes = "200px",
  alt = "",
  index = 0,
  priority,
}: {
  product: Product;
  id: string;
  sizes?: string;
  alt?: string;
  index?: number;
  priority?: boolean;
}) {
  const variant = product.kind === "watch" ? (index === 0 ? "product" : index % 2 ? "scene" : "closeup") : product.kind;
  return <Media slot="product" src={product.photos?.[index]} art={product.art} alt={alt} id={`${id}-${index}`} variant={variant} sizes={sizes} priority={priority} />;
}
