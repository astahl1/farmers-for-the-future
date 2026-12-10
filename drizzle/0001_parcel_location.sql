ALTER TABLE "parcels" DROP CONSTRAINT "parcels_farm_id_apn_unique";--> statement-breakpoint
ALTER TABLE "parcels" ADD COLUMN "state" text;--> statement-breakpoint
ALTER TABLE "parcels" ADD COLUMN "county" text;--> statement-breakpoint
ALTER TABLE "parcels" ADD COLUMN "municipality" text;--> statement-breakpoint
ALTER TABLE "parcels" ADD COLUMN "swis" text;--> statement-breakpoint
ALTER TABLE "parcels" ADD COLUMN "source" text;--> statement-breakpoint
ALTER TABLE "parcels" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "parcels" ADD CONSTRAINT "parcels_farm_location_apn_unique" UNIQUE NULLS NOT DISTINCT("farm_id","state","county","swis","apn");