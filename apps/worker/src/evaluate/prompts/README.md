# Prompt versions

Each folder (`v1`, `v2`, …) is one prompt version: `system.md` (instructions) and
`rubric.json` (heuristics, what to look for, severity scale, heuristic groups).

**A version that has been used for results is never edited.** Make a new folder
instead and point `PROMPT_VERSION` in `../config.ts` at it. Every AI call stores the
version it used in `ai_runs`, so results stay traceable to the exact prompt.

`manifest.json` holds a SHA-256 hash of every file. `prompt.test.ts` fails when a
file changes without its hash being updated, so no prompt can change by accident
(this folder is also excluded from Prettier for the same reason).

## Versions

- `v1`: the version of experiments E1 and E2.
- `v2` (2026-10-30): the request starts with the date of the audit, and `system.md` tells the
  model to use it, because the model took its training cutoff for today and reported
  copyright years like 2026 as dates in the future. `rubric.json` is unchanged (its version
  stays `v1`).
