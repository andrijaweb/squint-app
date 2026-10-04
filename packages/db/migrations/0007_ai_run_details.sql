ALTER TABLE "ai_runs" ADD COLUMN "provider" text NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "viewport" integer NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "heuristic_group" text NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "request" jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "usage" jsonb;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "finish_reason" text;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "duration_ms" integer;--> statement-breakpoint
ALTER TABLE "ai_runs" ADD COLUMN "dropped_findings" integer DEFAULT 0 NOT NULL;