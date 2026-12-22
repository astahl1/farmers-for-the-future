CREATE TABLE "dairy_rates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"farm_id" uuid NOT NULL,
	"starts_on" date NOT NULL,
	"milk_price" numeric(6, 2) NOT NULL,
	"feed_cost" numeric(6, 2) NOT NULL,
	CONSTRAINT "dairy_rates_farm_date_unique" UNIQUE("farm_id","starts_on")
);
--> statement-breakpoint
ALTER TABLE "dairy_rates" ADD CONSTRAINT "dairy_rates_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;