import { account, session, user, verification } from "@squint/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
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
});
