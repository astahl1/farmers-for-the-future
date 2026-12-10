ALTER TABLE "seasons" ADD COLUMN "yield_unit" text DEFAULT 'bu' NOT NULL;--> statement-breakpoint
ALTER TABLE "seasons" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_farm_name_category_unique" UNIQUE NULLS NOT DISTINCT("farm_id","name","category");