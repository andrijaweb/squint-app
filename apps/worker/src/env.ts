import { aiEffortSchema, aiProviderSchema, pipelineStageSchema } from "@squint/shared";
import { STORAGE_DRIVERS } from "@squint/storage";
import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  STORAGE_DRIVER: z.enum(STORAGE_DRIVERS).default("local"),
  STORAGE_LOCAL_DIR: z.string().min(1).default("./.data/storage"),
  /**
   * Local development only: audit localhost and other internal addresses (fixtures), with no
   * address check and no egress proxy. Never set in production (SSRF protection).
   */
  ALLOW_PRIVATE_URLS: z.preprocess(emptyToUndefined, z.stringbool().default(false)),
  /**
   * Walking skeleton only: makes the no-op pipeline fail in the given stage, so the
   * "failed" progress display can be checked by hand. Removed with the real stages.
   */
  NOOP_FAIL_AT: z.preprocess(emptyToUndefined, pipelineStageSchema.optional()),
  /** "mock" runs the pipeline with a demo model and no API calls; "google" calls Gemini. */
  AI_PROVIDER: z.preprocess(emptyToUndefined, aiProviderSchema.default("mock")),
  AI_MODEL: z.preprocess(emptyToUndefined, z.string().optional()),
  AI_EFFORT: z.preprocess(emptyToUndefined, aiEffortSchema.default("medium")),
  GOOGLE_GENERATIVE_AI_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  /**
   * Least time between the starts of two AI calls. The default allows 4 calls a minute:
   * a long page's request has about 47K input tokens (measured), so 4 stay under the free
   * tier's 250K tokens a minute even if cached tokens count, and under 5 requests a minute.
   */
  AI_MIN_CALL_INTERVAL_MS: z.preprocess(
    emptyToUndefined,
    z.coerce.number().int().min(0).default(15_000),
  ),
  /** `pnpm experiment` only: the account that owns the experiment's audits. */
  EXPERIMENT_OWNER_EMAIL: z.preprocess(emptyToUndefined, z.email().optional()),
  /** `pnpm experiment` only: the web app's base URL, for links to audits in exported files. */
  BETTER_AUTH_URL: z.preprocess(emptyToUndefined, z.url().optional()),
});

// Checked at startup, so a missing key fails the worker instead of every audit.
const withAiConfig = envSchema.superRefine((value, ctx) => {
  if (value.AI_PROVIDER !== "google") return;
  for (const name of ["AI_MODEL", "GOOGLE_GENERATIVE_AI_API_KEY"] as const) {
    if (!value[name]) {
      ctx.addIssue({
        code: "custom",
        path: [name],
        message: "required when AI_PROVIDER=google",
      });
    }
  }
});

const parsed = withAiConfig.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
