import { execFileSync } from "node:child_process";
import { REPO_ROOT } from "./paths";

/**
 * The files that can change results: everything except the web app, the documentation and
 * the experiment folders. `*.md` with glob magic matches top-level files only (README,
 * CLAUDE.md), so prompt files such as system.md still count.
 */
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

/** Uncommitted (also untracked) files that can change results. */
export function uncommittedChanges(): string[] {
  const output = git(["status", "--porcelain", "--untracked-files=all", "--", ...RESULT_PATHSPEC]);
  return output === "" ? [] : output.split("\n");
}

/** Files that can change results and differ between `commit` and the working tree. */
export function changedSince(commit: string): string[] {
  const output = git(["diff", "--name-only", commit, "--", ...RESULT_PATHSPEC]);
  return output === "" ? [] : output.split("\n");
}
