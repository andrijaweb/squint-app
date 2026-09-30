import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Web and worker share one .env in the repository root. Next.js only reads .env files
// from apps/web, so the root file is loaded here. Variables already set in the real
// environment (e.g. in production) take precedence over the file.
const rootEnvFile = path.resolve(import.meta.dirname, "../../.env");
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

const nextConfig: NextConfig = {
  // Workspace packages export TypeScript source (no build step), so Next.js compiles them.
  transpilePackages: ["@squint/db", "@squint/shared", "@squint/storage"],
  // BullMQ loads its Lua scripts from files next to its own code, which breaks when it is
  // bundled, so it is required from node_modules at runtime instead.
  serverExternalPackages: ["bullmq"],
};

export default nextConfig;
