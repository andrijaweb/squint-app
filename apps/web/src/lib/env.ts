import { STORAGE_DRIVERS } from "@squint/storage";
import { z } from "zod";

// Server-side configuration, validated once at startup so a missing variable fails
// loudly instead of surfacing later as a confusing runtime error.
const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32, "Generate one with: openssl rand -base64 32"),
  BETTER_AUTH_URL: z.url(),
  STORAGE_DRIVER: z.enum(STORAGE_DRIVERS).default("local"),
  STORAGE_LOCAL_DIR: z.string().min(1).default("./.data/storage"),
  /** Local development only: allow audits of localhost and other internal addresses (fixtures). */
  ALLOW_PRIVATE_URLS: z.preprocess(emptyToUndefined, z.stringbool().default(false)),
  /** When set, registering needs this code (production); unset, anyone can register. */
  SIGNUP_INVITE_CODE: z.preprocess(
    emptyToUndefined,
    z.string().min(12, "Use a long random code: openssl rand -base64 18").optional(),
  ),
});

/**
 * `next build` loads every route module to collect page data, but in a Docker image the
 * variables only exist when the container starts (they are set in Coolify). During the build
 * the required ones get placeholders that are never used: no page is prerendered from them,
 * and the database pool and the queue connect only on first use. The real check runs when
 * the server starts (instrumentation.ts).
 */
const BUILD_PLACEHOLDERS = {
  DATABASE_URL: "postgres://build.invalid/squint",
  REDIS_URL: "redis://build.invalid:6379",
  BETTER_AUTH_SECRET: "build-time-placeholder-never-used-at-runtime",
  BETTER_AUTH_URL: "http://build.invalid",
};
const isBuild = process.env.NEXT_PHASE === "phase-production-build";

const parsed = envSchema.safeParse(
  isBuild ? { ...BUILD_PLACEHOLDERS, ...process.env } : process.env,
);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
