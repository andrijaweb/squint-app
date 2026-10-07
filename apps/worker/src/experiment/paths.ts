import path from "node:path";
import type { ExperimentTarget } from "@squint/shared";
import { auditUrlSchema } from "@squint/shared";

// pnpm runs the experiment from apps/worker, so every path is resolved from this file's
// location, as the fixture test does, never from process.cwd().
export const REPO_ROOT = path.resolve(import.meta.dirname, "../../../..");
export const FIXTURES_DIR = path.join(REPO_ROOT, "fixtures");
export const PROMPTS_DIR = path.join(REPO_ROOT, "apps/worker/src/evaluate/prompts");

/**
 * Dry runs (name starting with "dry-") use the demo model and live in the git-ignored
 * .data folder, so they can never end up among the results in experiments/.
 */
export function isDryRun(name: string): boolean {
  return name.startsWith("dry-");
}

export function experimentDir(name: string): string {
  return isDryRun(name)
    ? path.join(REPO_ROOT, ".data/experiments", name)
    : path.join(REPO_ROOT, "experiments", name);
}

/** The URL a target is audited at; fixtures are served by the runner on 127.0.0.1. */
export function targetUrl(target: ExperimentTarget, fixturesPort: number | undefined): string {
  if ("url" in target) return target.url;
  return auditUrlSchema.parse(`http://127.0.0.1:${fixturesPort}/${target.fixture}/`);
}
