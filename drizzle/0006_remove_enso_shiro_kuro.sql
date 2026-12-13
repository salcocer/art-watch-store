-- Removes the Minimal watches without photos: Enso, Shiro and Kuro. The Minimal collection stays.
DELETE FROM "product_materials" WHERE "product_slug" IN ('enso', 'shiro', 'kuro');--> statement-breakpoint
DELETE FROM "products" WHERE "slug" IN ('enso', 'shiro', 'kuro');
