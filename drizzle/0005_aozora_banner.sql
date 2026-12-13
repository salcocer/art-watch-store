-- Aozora: photo 1 ("Foto para el carrusel") becomes the wide banner made for the home slideshow.
UPDATE "products"
SET "photos" = (
  SELECT jsonb_agg(CASE WHEN p->>'slot' = 'carousel' THEN jsonb_set(p, '{url}', '"/images/products/aozora/1-banner.jpg"') ELSE p END ORDER BY i)
  FROM jsonb_array_elements("photos") WITH ORDINALITY AS t(p, i)
)
WHERE "slug" = 'aozora';
