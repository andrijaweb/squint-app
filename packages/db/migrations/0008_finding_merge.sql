ALTER TABLE "findings" ADD COLUMN "duplicate_of_id" uuid;--> statement-breakpoint
ALTER TABLE "findings" ADD COLUMN "priority" smallint;--> statement-breakpoint
ALTER TABLE "findings" ADD CONSTRAINT "findings_duplicate_of_id_findings_id_fk" FOREIGN KEY ("duplicate_of_id") REFERENCES "public"."findings"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "findings" ADD CONSTRAINT "findings_priority_range" CHECK ("findings"."priority" between 1 and 3);--> statement-breakpoint
ALTER TABLE "findings" ADD CONSTRAINT "findings_duplicate_has_no_priority" CHECK ("findings"."duplicate_of_id" is null or "findings"."priority" is null);