import { timingSafeEqual } from "node:crypto";
import { account, session, user, verification } from "@squint/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { INVITE_CODE_HEADER } from "./auth-validation";
import { db } from "./db";
import { env } from "./env";

export const auth = betterAuth({
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: { user, session, account, verification },
  }),
  // Email + password only; email verification is out of scope (CLAUDE.md).
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  hooks: {
    // The deployed app is not open to everyone: with SIGNUP_INVITE_CODE set, signing up needs
    // the code (see docs/decisions.md). It comes in a header, because an unknown body field
    // would have to be declared as a user column. Better Auth's rate limit (3 sign-up attempts
    // per 10 s per address in production) makes guessing a long code hopeless.
    before: createAuthMiddleware((ctx) => {
      const expected = env.SIGNUP_INVITE_CODE;
      if (ctx.path === "/sign-up/email" && expected) {
        if (!sameSecret(ctx.headers?.get(INVITE_CODE_HEADER) ?? "", expected)) {
          throw new APIError("FORBIDDEN", {
            code: "INVALID_INVITE_CODE",
            message: "The invite code is not valid",
          });
        }
      }
      return Promise.resolve();
    }),
  },
});

/** Compares in constant time, so the response time does not reveal how much of the code matched. */
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
