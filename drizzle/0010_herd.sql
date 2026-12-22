CREATE TABLE "herd_counts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"farm_id" uuid NOT NULL,
	"counted_on" date NOT NULL,
	"milking" integer NOT NULL,
	"dry" integer NOT NULL,
	"heifers" integer NOT NULL,
	"calves" integer NOT NULL,
	CONSTRAINT "herd_counts_farm_date_unique" UNIQUE("farm_id","counted_on")
);
--> statement-breakpoint
CREATE TABLE "milk_records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"farm_id" uuid NOT NULL,
	"recorded_on" date NOT NULL,
	"days" integer DEFAULT 1 NOT NULL,
	"pounds" integer NOT NULL,
	"cows_milked" integer NOT NULL,
	"fat_pct" numeric(4, 2),
	"protein_pct" numeric(4, 2),
	"scc" integer,
	CONSTRAINT "milk_records_farm_date_unique" UNIQUE("farm_id","recorded_on")
);
--> statement-breakpoint
ALTER TABLE "herd_counts" ADD CONSTRAINT "herd_counts_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "milk_records" ADD CONSTRAINT "milk_records_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;