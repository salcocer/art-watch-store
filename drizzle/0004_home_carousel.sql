-- Products picked for the home page carousel ("Mostrar en el carrusel de inicio").
ALTER TABLE "products" ADD COLUMN "home_carousel" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "home_carousel_pos" integer;--> statement-breakpoint
ALTER TABLE "products" ADD COLUMN "home_carousel_at" timestamp with time zone;
