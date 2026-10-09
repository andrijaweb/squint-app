# 2026-10-07 — E1: fixtures

All nine fixtures, five repetitions each. On fixtures the ground truth is known exactly
(`expected/`), so this run measures precision and recall of the rules and of the AI, and
the stability of both between repetitions.

## Setup

- Commit `b3da6d1` (branch `feat/experiment`), `gemini-3.5-flash-lite`, effort `medium`
  (thinking level), prompt and rubric `v1`, AI calls at least 15 s apart.
- Targets: the six rule fixtures (`low-contrast`, `missing-labels`, `heading-structure`,
  `small-targets`, `type-scale`, `spacing`) and the three heuristic fixtures (`order-form`,
  `promo-modal`, `product-list`), served by the runner on 127.0.0.1:4010.
- Run on 2026-10-07 from 12:08 to 13:28 (Belgrade time), on the author's Windows laptop.

## What happened during the run

- 45 of 45 runs complete; all 270 AI calls succeeded (270 of the 500 free requests that day).
- 51 audits in total: after 38 audits Claude Code (which had started the run) stopped the
  shell around the runner because the machine ran low on memory. The runner process kept
  going, but from then on Chromium could not start (`0xC0000142`, a Windows DLL
  initialization failure typical of a process whose parent console is gone), so the next six
  audits failed at the browser launch, before any AI call. They are kept in `runs.csv` with
  `complete = false`; `pnpm experiment run` then repeated those six slots.
- The capture of `heading-structure` in repetition 5 took 125 s instead of about 17 s, while
  memory was short (the outlier in its capture duration).

## Results before labeling

- **Rules:** precision 1.0 and recall 1.0 on the six rule fixtures in every repetition
  (60 TP, 0 FP, 0 FN), nothing on the three heuristic fixtures, and identical problems in
  every repetition (Jaccard 1.0). Lighthouse scores were identical in every repetition except
  the performance score of `type-scale` (98–100).
- **Same input:** for every fixture, viewport and heuristic group the request text and the
  screenshots were byte-identical in all five repetitions (54 of 54 combinations). Every
  difference in AI findings below therefore comes from the model, not from the page.
- **AI stability** (automatic key: heuristic + element; page-level problems never match):
  mean pairwise Jaccard 0.44 ± 0.17 over the nine fixtures, from 0.13 (`small-targets`) to
  0.63 (`heading-structure`); 2.2 to 10.2 problems per run. The manual clusters will raise
  this where the model described the same problem under another heuristic or element.
- **AI calls:** 2.8K input tokens on average (2.3–4.0K), none cached (under Gemini's 4,096-
  token minimum), 1.2K output tokens of which 0.9K thinking, 5.0 s per call (1.2–10.1 s).
  No finding was dropped and no selector was unknown. The evaluating stage took about 79 s
  per audit, of which 75 s are the five 15 s gaps between calls.
- 267 AI problems to label (`labels.csv`); precision and recall of the AI follow from the
  labels.
