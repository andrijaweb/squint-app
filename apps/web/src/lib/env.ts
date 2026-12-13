import { STORAGE_DRIVERS } from "@squint/storage";
import { z } from "zod";

// Server configuration, validated once at startup.
const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  REDIS_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32, "Generate one with: openssl rand -base64 32"),
  BETTER_AUTH_URL: z.url(),
  STORAGE_DRIVER: z.enum(STORAGE_DRIVERS).default("local"),
  STORAGE_LOCAL_DIR: z.string().min(1).default("./.data/storage"),
  // Local development only: allows internal addresses (fixtures)
  ALLOW_PRIVATE_URLS: z.preprocess(emptyToUndefined, z.stringbool().default(false)),
  // When set, registration needs this code
  SIGNUP_INVITE_CODE: z.preprocess(
    emptyToUndefined,
    z.string().min(12, "Use a long random code: openssl rand -base64 18").optional(),
  ),
});

// `next build` loads every route without runtime variables, so required ones get
// placeholders during the build. The real check runs at startup (instrumentation.ts).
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
