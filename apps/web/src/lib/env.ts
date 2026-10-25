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

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  throw new Error(`Invalid environment variables:\n${z.prettifyError(parsed.error)}`);
}

export const env = parsed.data;
