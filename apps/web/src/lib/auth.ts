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
  // Email and password only.
  emailAndPassword: {
    enabled: true,
    autoSignIn: true,
  },
  hooks: {
    // With SIGNUP_INVITE_CODE set, signing up needs the code. It comes in a header,
    // because an unknown body field would have to be a user column.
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

// Constant-time comparison, so response time does not reveal the code.
function sameSecret(given: string, expected: string): boolean {
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
