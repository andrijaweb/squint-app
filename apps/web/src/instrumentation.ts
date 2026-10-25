/**
 * Runs once when the Next.js server starts. Loading the environment module here validates
 * the variables at startup, so a misconfigured container fails at once instead of on its
 * first request (route modules are only loaded when they are first used).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./lib/env");
  }
}
