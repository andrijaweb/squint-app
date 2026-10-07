CREATE TABLE "experiments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"plan" jsonb NOT NULL,
	"config" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "experiments_name_unique" UNIQUE("name")
);
--> statement-breakpoint
ALTER TABLE "audits" ADD COLUMN "experiment_id" uuid;--> statement-breakpoint
ALTER TABLE "audits" ADD COLUMN "rep" smallint;--> statement-breakpoint
ALTER TABLE "audits" ADD CONSTRAINT "audits_experiment_id_experiments_id_fk" FOREIGN KEY ("experiment_id") REFERENCES "public"."experiments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audits_experiment_id_idx" ON "audits" USING btree ("experiment_id");--> statement-breakpoint
ALTER TABLE "audits" ADD CONSTRAINT "audits_experiment_has_rep" CHECK (("audits"."experiment_id" is null) = ("audits"."rep" is null));--> statement-breakpoint
ALTER TABLE "audits" ADD CONSTRAINT "audits_rep_positive" CHECK ("audits"."rep" >= 1);