-- Removes the Shōnen, Shōjo, Mecha and Kawaii collections and the watches in them.
-- Minimal, Anime and Nature watches, straps and cases are untouched.
DELETE FROM "product_materials" WHERE "product_slug" IN (SELECT "slug" FROM "products" WHERE "kind" = 'watch' AND "theme" IN ('shonen', 'shojo', 'mecha', 'kawaii'));--> statement-breakpoint
DELETE FROM "products" WHERE "kind" = 'watch' AND "theme" IN ('shonen', 'shojo', 'mecha', 'kawaii');--> statement-breakpoint
DELETE FROM "collections" WHERE "slug" IN ('shonen', 'shojo', 'mecha', 'kawaii');
