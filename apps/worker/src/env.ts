import { pipelineStageSchema } from "@squint/shared";
import { STORAGE_DRIVERS } from "@squint/storage";
import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  STORAGE_DRIVER: z.enum(STORAGE_DRIVERS).default("local"),
  STORAGE_LOCAL_DIR: z.string().min(1).default("./.data/storage"),
  /**
   * Walking skeleton only: makes the no-op pipeline fail in the given stage, so the
   * "failed" progress display can be checked by hand. Removed with the real stages.
   */
  NOOP_FAIL_AT: z.preprocess(emptyToUndefined, pipelineStageSchema.optional()),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
