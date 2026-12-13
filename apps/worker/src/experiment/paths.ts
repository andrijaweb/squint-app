import path from "node:path";
import type { ExperimentTarget } from "@squint/shared";
import { auditUrlSchema } from "@squint/shared";

// Resolved from this file's location, never from process.cwd().
export const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");
export const FIXTURES_DIR = path.join(REPO_ROOT, "fixtures");
export const PROMPTS_DIR = path.join(REPO_ROOT, "apps/worker/src/evaluate/prompts");

// Dry runs use the demo model and stay in .data, so they never end up in experiments/.
export function isDryRun(name: string): boolean {
  return name.startsWith("dry-");
}

export function experimentDir(name: string): string {
  return isDryRun(name)
    ? path.join(REPO_ROOT, ".data/experiments", name)
    : path.join(REPO_ROOT, "experiments", name);
}

export function targetUrl(target: ExperimentTarget, fixturesPort: number | undefined): string {
  if ("url" in target) return target.url;
  return auditUrlSchema.parse(`http://127.0.0.1:${fixturesPort}/${target.fixture}/`);
}
