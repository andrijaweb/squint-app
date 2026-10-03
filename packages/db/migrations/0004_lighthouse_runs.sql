CREATE TABLE "lighthouse_runs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"audit_id" uuid NOT NULL,
	"report_key" text NOT NULL,
	"lighthouse_version" text NOT NULL,
	"form_factor" text NOT NULL,
	"scores" jsonb NOT NULL,
	"runtime_error" text,
	"duration_ms" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lighthouse_runs_audit_id_unique" UNIQUE("audit_id")
);
--> statement-breakpoint
ALTER TABLE "lighthouse_runs" ADD CONSTRAINT "lighthouse_runs_audit_id_audits_id_fk" FOREIGN KEY ("audit_id") REFERENCES "public"."audits"("id") ON DELETE cascade ON UPDATE no action;