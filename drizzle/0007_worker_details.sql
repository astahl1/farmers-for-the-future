CREATE TABLE "worker_certifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"worker_id" uuid NOT NULL,
	"name" text NOT NULL,
	"number" text,
	"expires_on" date
);
--> statement-breakpoint
ALTER TABLE "workers" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "workers" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "workers" ADD COLUMN "sms_consent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "worker_certifications" ADD CONSTRAINT "worker_certifications_worker_id_workers_id_fk" FOREIGN KEY ("worker_id") REFERENCES "public"."workers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "worker_certifications_worker_idx" ON "worker_certifications" USING btree ("worker_id");