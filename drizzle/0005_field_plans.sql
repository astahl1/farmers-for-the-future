CREATE TYPE "public"."field_status" AS ENUM('planted', 'growing', 'harvest', 'resting');--> statement-breakpoint
CREATE TABLE "field_plans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"field_id" uuid NOT NULL,
	"year" integer NOT NULL,
	"crop" text,
	"variety" text,
	"planting_date" date,
	"planting_cost_per_acre" numeric(10, 2),
	"seed_rate" numeric(12, 2),
	"seed_unit" text DEFAULT 'seeds' NOT NULL,
	"seed_per_bag" numeric(12, 2),
	"seed_bag_cost" numeric(10, 2),
	"harvest_date" date,
	"harvest_cost_per_acre" numeric(10, 2),
	"notes" text,
	CONSTRAINT "field_plans_field_year_unique" UNIQUE("field_id","year")
);
--> statement-breakpoint
CREATE TABLE "planned_sprays" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"plan_id" uuid NOT NULL,
	"spray_on" date,
	"category" "input_category" NOT NULL,
	"product_name" text NOT NULL,
	"rate" numeric(12, 4),
	"unit" text,
	"unit_cost" numeric(10, 4),
	"application_cost_per_acre" numeric(10, 2),
	"acres" numeric(10, 2)
);
--> statement-breakpoint
ALTER TABLE "fields" ADD COLUMN "status" "field_status";--> statement-breakpoint
ALTER TABLE "field_plans" ADD CONSTRAINT "field_plans_field_id_fields_id_fk" FOREIGN KEY ("field_id") REFERENCES "public"."fields"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planned_sprays" ADD CONSTRAINT "planned_sprays_plan_id_field_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."field_plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "planned_sprays_plan_idx" ON "planned_sprays" USING btree ("plan_id");