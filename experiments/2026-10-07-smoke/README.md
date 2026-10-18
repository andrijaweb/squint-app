# 2026-10-07 — smoke test

First run of `pnpm experiment` with the real model: does the whole chain (run, export,
metrics) work, and does the model see the planted heuristic issues at all? One run is not a
result; this folder is kept as the record of that check.

## Setup

- Commit `6be8580` (the experiment tooling and the three heuristic fixtures).
- `gemini-3.5-flash-lite`, effort `medium` (thinking level), prompt and rubric `v1`, calls
  15 s apart.
- One target, the `order-form` fixture (4 planted heuristic issues), one repetition.

## Results

- The audit took 101 s; all 6 AI calls succeeded (5.5–8 s each). Input 2.8K tokens per call
  at 1440 px and 3.8K at 390 px, so nothing was cached (Gemini caches from 4,096 tokens);
  output 1.3–2.2K tokens, of which 1.0–1.8K were thinking.
- 15 AI findings, merged into 10 problems; the rules found nothing, as intended.
- `suggested_match` (same element) points to all four planted issues; to be confirmed by
  labeling. Two were seen at one viewport only (the date format at 1440 px, the "clear all"
  button at 390 px).
- The same problem came under different heuristics: the placeholder-only phone field as H4,
  H5 and H6, the error code as H2 and H9. The merge keeps them apart (different category),
  which is what the manual clusters in `labels.csv` are for.
- Not planted, but plausible: the site name does not link to the home page (H3; the model
  also reported it on `small-targets` on 2026-10-04), and the cake notes field has no hint
  (H10).

Not labeled; `metrics.md` therefore shows no AI precision or recall.
