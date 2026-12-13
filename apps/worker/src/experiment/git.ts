import { execFileSync } from "node:child_process";
import { REPO_ROOT } from "./paths";

// Files that can change results: everything except the web app, the docs and the experiments.
// `*.md` with glob magic matches only top-level files, so prompt files still count.
const RESULT_PATHSPEC = [
  ".",
  ":(exclude)experiments",
  ":(exclude)docs",
  ":(exclude)apps/web",
  ":(exclude,glob)*.md",
];

function git(args: string[]): string {
  return execFileSync("git", args, { cwd: REPO_ROOT, encoding: "utf8" }).trim();
}

export function headCommit(): string {
  return git(["rev-parse", "HEAD"]);
}

// Uncommitted (also untracked) files that can change results.
export function uncommittedChanges(): string[] {
  const output = git(["status", "--porcelain", "--untracked-files=all", "--", ...RESULT_PATHSPEC]);
  return output === "" ? [] : output.split("\n");
}

export function changedSince(commit: string): string[] {
  const output = git(["diff", "--name-only", commit, "--", ...RESULT_PATHSPEC]);
  return output === "" ? [] : output.split("\n");
}
