# Metrics: 2026-10-07-smoke

Computed 2026-10-07T09:59:17.921Z by `pnpm experiment metrics` from the exported files; only complete runs count. AI problems labeled: 0 of 10. Definitions: docs/decisions.md.

## Runs

| target | kind | complete runs | audits run |
| --- | --- | --- | --- |
| order-form | fixture | 1 | 1 |

## Rules on fixtures: precision and recall

Automatic matching (category + element, and the viewport where expected.json names one). Lighthouse findings are not planted issues and are left out.

| target | TP | FP | FN | precision | recall | missed (runs) | extra (runs) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| order-form | 0 | 0 | 0 | — | — | — | — |
| **all** | 0 | 0 | 0 | — | — |  |  |

## AI findings: labels, precision and recall

Strict precision counts only planted issues as correct, lenient precision any real problem; unsure labels are left out of both. Recall is over the planted heuristic issues, per run, and only shown once every AI problem of the target is labeled.

| target | problems | labeled | valid | invalid | unsure | precision strict | precision lenient | heuristic issues found | recall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| order-form | 10 | 0 | 0 | 0 | 0 | — | — | — | — |
| **all fixtures** | 10 | 0 | 0 | 0 | 0 | — | — | — | — |
| **all pages** | 0 | 0 | 0 | 0 | 0 | — | — | — | — |

## Stability between repetitions

Problems = findings after merging. Jaccard = |A ∩ B| / |A ∪ B| for every pair of runs; severity agreement = share of problems found in at least two runs that had the same severity in all.

| target | checks | runs | problems per run | Jaccard | distinct | in all runs | in one run | severity agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| order-form | rules (axe + custom) | 1 | 0.0 | — | 0 | 0 | 0 | — |
| order-form | Lighthouse | 1 | 0.0 | — | 0 | 0 | 0 | — |
| order-form | AI, automatic key | 1 | 10.0 | — | 10 | 10 | 10 | — |
| order-form | AI, manual clusters | 1 | 10.0 | — | 10 | 10 | 10 | — |

| checks | mean Jaccard over targets |
| --- | --- |
| rules (axe + custom) | — |
| Lighthouse | — |
| AI, automatic key | — |
| AI, manual clusters | — |

## Same AI input in every repetition

Viewport × heuristic group combinations whose request text and screenshots were byte-identical in all complete runs.

| target | identical / combinations |
| --- | --- |
| order-form | 6 / 6 |

## Lighthouse scores (mean ± sd, min–max)

| target | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- |
| order-form | 100.0 (100–100) | 100.0 (100–100) | 100.0 (100–100) | 90.0 (90–90) |

## Durations in seconds (mean ± sd)

| target | total | capturing | checking | evaluating | merging |
| --- | --- | --- | --- | --- | --- |
| order-form | 101.1 | 17.9 | 0.0 | 83.1 | 0.0 |

## AI calls (all audits run, also incomplete ones)

| target | calls | failed | seconds | input tokens | cached input | output tokens | reasoning | dropped findings | unknown selectors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| order-form | 6 | 0 | 6.8 ± 1.0 | 3310 ± 530 | 0 ± 0 | 1800 ± 402 | 1343 ± 336 | 0 | 0 |
