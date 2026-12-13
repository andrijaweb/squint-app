import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

// Next.js reads .env only from apps/web, so the shared root .env is loaded here.
const rootEnvFile = path.resolve(import.meta.dirname, "../../.env");
if (existsSync(rootEnvFile)) {
  process.loadEnvFile(rootEnvFile);
}

const nextConfig: NextConfig = {
  // The Docker image needs only the traced files.
  output: "standalone",
  outputFileTracingRoot: path.resolve(import.meta.dirname, "../.."),
  // Workspace packages are TypeScript source without a build step.
  transpilePackages: ["@squint/db", "@squint/shared", "@squint/storage"],
  // BullMQ loads its Lua scripts from files, so it must not be bundled.
  serverExternalPackages: ["bullmq"],
};

export default nextConfig;
