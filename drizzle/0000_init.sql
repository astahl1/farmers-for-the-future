CREATE EXTENSION IF NOT EXISTS postgis;--> statement-breakpoint
CREATE TYPE "public"."input_category" AS ENUM('seed', 'fertilizer', 'herbicide', 'pesticide', 'fungicide', 'other_spray', 'custom_work', 'other');--> statement-breakpoint
CREATE TYPE "public"."tenure" AS ENUM('owned', 'cash_rent', 'share_rent');--> statement-breakpoint
CREATE TABLE "farms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"county" text,
	"state" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fields" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"farm_id" uuid NOT NULL,
	"name" text NOT NULL,
	"boundary" geometry(MultiPolygon, 4326) NOT NULL,
	"tillable_acres" numeric(10, 2) NOT NULL,
	"irrigated" boolean DEFAULT false NOT NULL,
	"land_cost_per_acre" numeric(10, 2),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "input_applications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"applied_on" date,
	"category" "input_category" NOT NULL,
	"product_id" uuid,
	"product_name" text NOT NULL,
	"rate" numeric(12, 4) NOT NULL,
	"unit" text NOT NULL,
	"unit_cost" numeric(10, 4) NOT NULL,
	"acres_applied" numeric(10, 2) NOT NULL
);
--> statement-breakpoint
CREATE TABLE "labor_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"season_id" uuid NOT NULL,
	"performed_on" date,
	"operation" text NOT NULL,
	"hours" numeric(8, 2) DEFAULT '0' NOT NULL,
	"hourly_rate" numeric(8, 2) DEFAULT '0' NOT NULL,
	"custom_cost" numeric(10, 2) DEFAULT '0' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "parcels" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"farm_id" uuid NOT NULL,
	"apn" text NOT NULL,
	"county_fips" text,
	"owner_name" text,
	"deeded_acres" numeric(10, 2),
	"tenure" "tenure" DEFAULT 'owned' NOT NULL,
	"land_cost_per_acre" numeric(10, 2),
	"boundary" geometry(MultiPolygon, 4326),
	CONSTRAINT "parcels_farm_id_apn_unique" UNIQUE("farm_id","apn")
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"farm_id" uuid,
	"name" text NOT NULL,
	"category" "input_category" NOT NULL,
	"unit" text NOT NULL,
	"default_unit_cost" numeric(10, 4)
);
--> statement-breakpoint
CREATE TABLE "seasons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"field_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"crop" text NOT NULL,
	"variety" text,
	"planting_date" date,
	"harvest_date" date,
	"yield_bu_per_acre" numeric(8, 2),
	"sale_price_per_bu" numeric(8, 4),
	CONSTRAINT "seasons_field_id_year_unique" UNIQUE("field_id","year")
);
--> statement-breakpoint
ALTER TABLE "fields" ADD CONSTRAINT "fields_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "input_applications" ADD CONSTRAINT "input_applications_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "input_applications" ADD CONSTRAINT "input_applications_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "labor_entries" ADD CONSTRAINT "labor_entries_season_id_seasons_id_fk" FOREIGN KEY ("season_id") REFERENCES "public"."seasons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "seasons" ADD CONSTRAINT "seasons_field_id_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."fields"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "fields_boundary_gix" ON "fields" USING gist ("boundary");--> statement-breakpoint
CREATE INDEX "parcels_boundary_gix" ON "parcels" USING gist ("boundary");