CREATE TABLE "user_photos" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"image" "bytea" NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "farms" DROP CONSTRAINT "farms_owner_id_unique";--> statement-breakpoint
-- Saved dashboards move to the account's farm; until now every account had exactly one.
ALTER TABLE "dashboard_layouts" ADD COLUMN "farm_id" uuid;--> statement-breakpoint
UPDATE "dashboard_layouts" SET "farm_id" = "farms"."id" FROM "farms" WHERE "farms"."owner_id" = "dashboard_layouts"."user_id";--> statement-breakpoint
DELETE FROM "dashboard_layouts" WHERE "farm_id" IS NULL;--> statement-breakpoint
ALTER TABLE "dashboard_layouts" ALTER COLUMN "farm_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "dashboard_layouts" DROP CONSTRAINT "dashboard_layouts_pkey";--> statement-breakpoint
ALTER TABLE "dashboard_layouts" ADD CONSTRAINT "dashboard_layouts_user_id_farm_id_pk" PRIMARY KEY("user_id","farm_id");--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "type" text DEFAULT 'field_crops' NOT NULL;--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "legal_name" text;--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "street" text;--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "street2" text;--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "city" text;--> statement-breakpoint
ALTER TABLE "farms" ADD COLUMN "zip" text;--> statement-breakpoint
ALTER TABLE "sessions" ADD COLUMN "farm_id" uuid;--> statement-breakpoint
ALTER TABLE "user_photos" ADD CONSTRAINT "user_photos_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dashboard_layouts" ADD CONSTRAINT "dashboard_layouts_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_farm_id_farms_id_fk" FOREIGN KEY ("farm_id") REFERENCES "public"."farms"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "farms_owner_idx" ON "farms" USING btree ("owner_id");