CREATE TABLE "captures" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"audit_id" uuid NOT NULL,
	"viewport_width" integer NOT NULL,
	"viewport_height" integer NOT NULL,
	"final_url" text NOT NULL,
	"http_status" integer,
	"page_height" integer NOT NULL,
	"captured_height" integer NOT NULL,
	"screenshot_key" text NOT NULL,
	"segment_keys" jsonb NOT NULL,
	"dom_summary_key" text NOT NULL,
	"element_count" integer NOT NULL,
	"load_ms" integer NOT NULL,
	"warnings" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "captures_audit_id_viewport_width_unique" UNIQUE("audit_id","viewport_width")
);
--> statement-breakpoint
ALTER TABLE "captures" ADD CONSTRAINT "captures_audit_id_audits_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."audits"("id") ON DELETE cascade ON UPDATE no action;