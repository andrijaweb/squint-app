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

## Labeling

Labeled on 2026-10-18 by the author, following `docs/decisions.md` ("Labeling scope"): the
124 AI problems of the three fixtures with planted heuristic issues, in 53 groups
(`label-groups.csv`, made with `pnpm experiment label-groups`), copied into `labels.csv` with
`pnpm experiment apply-labels`. The AI problems on the six rule fixtures are not labeled.

Two mechanical corrections were made to the filled-in file before applying it: four
`verdict` cells held the verdict followed by an explanation, which was moved to `note`
word for word; three groups of `order-form` ("no contact or help") had `product-list-4` in
`matches`, an issue planted on another fixture, so `matches` was cleared and the verdict
(`valid`) kept.

The planted issue `promo-modal-2` (the menu does not mark the current page) counts under the
rule for such findings (`docs/decisions.md`, "When the current page is not marked…"): the
fixture's menu links are placeholders that stand for separate pages.

## Results after labeling

For `order-form`, `promo-modal` and `product-list` together (15 runs):

- **Precision:** lenient 0.95 (117 valid, 6 invalid, 1 unsure; 95 % Wilson interval from 0.90
  to 0.98), strict 0.80 (problems that describe a planted issue).
- **Recall:** 48 of 50 planted issues found (0.96). The only misses: the date field without a
  format (`order-form-2`) in repetitions 1 and 3. Every other planted issue was found in
  every repetition.
- **Invalid findings:** all six are on `promo-modal`. The model read the mailing list dialog
  over the page as a layout fault ("the dialog overlaps the navigation", "the backdrop is
  missing") instead of a dialog that cannot be closed.
- **Stability with manual clusters** (groups matched to the same planted issue form one
  cluster): mean pairwise Jaccard 0.69 against 0.51 with the automatic key (`order-form` 0.59,
  `promo-modal` 0.56, `product-list` 0.92). On `product-list` four of its five problems
  appeared in every repetition.

`metrics.md` has the tables; its "mean Jaccard over targets" for manual clusters also
averages the six unlabeled rule fixtures, where manual and automatic keys are the same.
