// Runs once when the server starts, so missing variables fail at startup, not on the first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    await import("./lib/env");
  }
}
