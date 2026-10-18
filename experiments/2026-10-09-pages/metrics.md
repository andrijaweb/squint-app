# Metrics: 2026-10-09-pages

Computed 2026-10-18T12:17:31.325Z by `pnpm experiment metrics` from the exported files; only complete runs count. AI problems labeled: 36 of 207. Definitions: docs/decisions.md.

## Runs

| target | kind | complete runs | audits run |
| --- | --- | --- | --- |
| example | page | 5 | 5 |
| gov-uk | page | 5 | 5 |
| fimek | page | 5 | 5 |
| wikipedia | page | 5 | 5 |
| gigatron | page | 5 | 5 |
| euprava | page | 5 | 6 |

## AI findings: labels, precision and recall

Strict precision counts only planted issues as correct, lenient precision any real problem; unsure labels are left out of both, and the 95 % Wilson interval in brackets shows how far a precision from a labeled sample can be off. Recall is over the planted heuristic issues, per run, and only shown once every AI problem of the target is labeled.

| target | problems | labeled | valid | invalid | unsure | precision strict | precision lenient | heuristic issues found | recall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| example | 6 | 6 | 6 | 0 | 0 | — | 1.00 [0.61, 1.00] | — | — |
| gov-uk | 27 | 6 | 6 | 0 | 0 | — | 1.00 [0.61, 1.00] | — | — |
| fimek | 55 | 6 | 5 | 0 | 1 | — | 1.00 [0.57, 1.00] | — | — |
| wikipedia | 31 | 6 | 6 | 0 | 0 | — | 1.00 [0.61, 1.00] | — | — |
| gigatron | 41 | 6 | 6 | 0 | 0 | — | 1.00 [0.61, 1.00] | — | — |
| euprava | 47 | 6 | 6 | 0 | 0 | — | 1.00 [0.61, 1.00] | — | — |
| **all fixtures** | 0 | 0 | 0 | 0 | 0 | — | — | — | — |
| **all pages** | 207 | 36 | 35 | 0 | 1 | — | 1.00 [0.90, 1.00] | — | — |

## Stability between repetitions

Problems = findings after merging. Jaccard = |A ∩ B| / |A ∪ B| for every pair of runs; severity agreement = share of problems found in at least two runs that had the same severity in all.

| target | checks | runs | problems per run | Jaccard | distinct | in all runs | in one run | severity agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| example | rules (axe + custom) | 5 | 1.0 ± 0.0 | 1.00 ± 0.00 | 1 | 1 | 0 | 100.0 % |
| example | Lighthouse | 5 | 1.0 ± 0.0 | 1.00 ± 0.00 | 1 | 1 | 0 | 100.0 % |
| example | AI, automatic key | 5 | 1.2 ± 0.4 | 0.60 ± 0.52 | 3 | 0 | 2 | 100.0 % |
| example | AI, manual clusters | 5 | 1.2 ± 0.4 | 0.60 ± 0.52 | 3 | 0 | 2 | 100.0 % |
| gov-uk | rules (axe + custom) | 5 | 81.0 ± 0.0 | 1.00 ± 0.00 | 81 | 81 | 0 | 100.0 % |
| gov-uk | Lighthouse | 5 | 0.4 ± 0.5 | 0.40 ± 0.52 | 1 | 0 | 0 | 100.0 % |
| gov-uk | AI, automatic key | 5 | 5.4 ± 1.8 | 0.13 ± 0.03 | 21 | 1 | 18 | 100.0 % |
| gov-uk | AI, manual clusters | 5 | 5.4 ± 1.8 | 0.13 ± 0.03 | 21 | 1 | 18 | 100.0 % |
| fimek | rules (axe + custom) | 5 | 126.8 ± 1.1 | 0.93 ± 0.01 | 144 | 122 | 20 | 100.0 % |
| fimek | Lighthouse | 5 | 3.0 ± 0.0 | 1.00 ± 0.00 | 3 | 3 | 0 | 100.0 % |
| fimek | AI, automatic key | 5 | 11.0 ± 1.0 | 0.19 ± 0.05 | 37 | 2 | 29 | 50.0 % |
| fimek | AI, manual clusters | 5 | 11.0 ± 1.0 | 0.19 ± 0.05 | 37 | 2 | 29 | 50.0 % |
| wikipedia | rules (axe + custom) | 5 | 396.0 ± 0.0 | 1.00 ± 0.00 | 397 | 395 | 1 | 100.0 % |
| wikipedia | Lighthouse | 5 | 1.2 ± 0.4 | 0.80 ± 0.26 | 2 | 1 | 1 | 100.0 % |
| wikipedia | AI, automatic key | 5 | 6.2 ± 1.3 | 0.10 ± 0.09 | 24 | 0 | 20 | 50.0 % |
| wikipedia | AI, manual clusters | 5 | 6.2 ± 1.3 | 0.10 ± 0.09 | 24 | 0 | 20 | 50.0 % |
| gigatron | rules (axe + custom) | 5 | 214.0 ± 0.0 | 0.99 ± 0.00 | 216 | 213 | 1 | 100.0 % |
| gigatron | Lighthouse | 5 | 3.0 ± 0.0 | 1.00 ± 0.00 | 3 | 3 | 0 | 100.0 % |
| gigatron | AI, automatic key | 5 | 8.2 ± 1.6 | 0.30 ± 0.07 | 24 | 2 | 19 | 60.0 % |
| gigatron | AI, manual clusters | 5 | 8.2 ± 1.6 | 0.30 ± 0.07 | 24 | 2 | 19 | 60.0 % |
| euprava | rules (axe + custom) | 5 | 102.0 ± 0.0 | 0.98 ± 0.02 | 104 | 100 | 2 | 100.0 % |
| euprava | Lighthouse | 5 | 3.2 ± 1.8 | 0.60 ± 0.52 | 4 | 0 | 0 | 100.0 % |
| euprava | AI, automatic key | 5 | 9.4 ± 1.5 | 0.30 ± 0.09 | 26 | 1 | 18 | 62.5 % |
| euprava | AI, manual clusters | 5 | 9.4 ± 1.5 | 0.30 ± 0.09 | 26 | 1 | 18 | 62.5 % |

| checks | mean Jaccard over targets |
| --- | --- |
| rules (axe + custom) | 0.98 ± 0.03 |
| Lighthouse | 0.80 ± 0.25 |
| AI, automatic key | 0.27 ± 0.18 |
| AI, manual clusters | 0.27 ± 0.18 |

## Same AI input in every repetition

Viewport × heuristic group combinations whose request text and screenshots were byte-identical in all complete runs.

| target | identical / combinations |
| --- | --- |
| example | 6 / 6 |
| gov-uk | 0 / 6 |
| fimek | 0 / 6 |
| wikipedia | 6 / 6 |
| gigatron | 0 / 6 |
| euprava | 0 / 6 |

## Lighthouse scores (mean ± sd, min–max)

| target | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- |
| example | 100.0 ± 0.0 (100–100) | 96.0 ± 0.0 (96–96) | 100.0 ± 0.0 (100–100) | 80.0 ± 0.0 (80–80) |
| gov-uk | 91.2 ± 12.0 (78–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) |
| fimek | 33.8 ± 5.4 (27–39) | 88.0 ± 0.0 (88–88) | 69.0 ± 0.0 (69–69) | 100.0 ± 0.0 (100–100) |
| wikipedia | 91.8 ± 13.9 (67–98) | 93.0 ± 0.0 (93–93) | 73.0 ± 0.0 (73–73) | 92.0 ± 0.0 (92–92) |
| gigatron | 39.8 ± 0.8 (39–41) | 82.0 ± 0.0 (82–82) | 73.0 ± 0.0 (73–73) | 100.0 ± 0.0 (100–100) |
| euprava | 17.0 ± 1.8 (15–19) | 70.0 ± 0.0 (70–70) | 77.0 ± 0.0 (77–77) | 58.0 ± 0.0 (58–58) |

## Durations in seconds (mean ± sd)

| target | total | capturing | checking | evaluating | merging |
| --- | --- | --- | --- | --- | --- |
| example | 96.9 ± 2.0 | 19.1 ± 1.8 | 0.0 ± 0.0 | 77.7 ± 0.2 | 0.0 ± 0.0 |
| gov-uk | 105.6 ± 1.1 | 24.4 ± 0.9 | 0.1 ± 0.0 | 81.1 ± 0.9 | 0.1 ± 0.0 |
| fimek | 158.0 ± 15.5 | 60.8 ± 14.2 | 0.1 ± 0.0 | 97.0 ± 2.0 | 0.2 ± 0.0 |
| wikipedia | 157.5 ± 14.1 | 75.9 ± 12.5 | 0.2 ± 0.0 | 80.6 ± 1.6 | 0.7 ± 0.1 |
| gigatron | 134.9 ± 1.5 | 52.3 ± 1.7 | 0.1 ± 0.0 | 82.2 ± 1.3 | 0.3 ± 0.1 |
| euprava | 167.6 ± 45.7 | 83.9 ± 43.1 | 0.1 ± 0.0 | 83.4 ± 2.6 | 0.2 ± 0.0 |

## AI calls (all audits run, also incomplete ones)

| target | calls | failed | seconds | input tokens | cached input | output tokens | reasoning | dropped findings | unknown selectors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| example | 30 | 0 | 3.2 ± 0.8 | 3051 ± 529 | 0 ± 0 | 645 ± 305 | 582 ± 246 | 0 | 0 |
| gov-uk | 30 | 0 | 7.4 ± 1.6 | 24114 ± 103 | 13283 ± 10312 | 1488 ± 504 | 1299 ± 442 | 0 | 2 |
| fimek | 30 | 0 | 15.0 ± 5.0 | 41638 ± 5129 | 10290 ± 15987 | 2035 ± 802 | 1645 ± 557 | 0 | 5 |
| wikipedia | 30 | 0 | 10.3 ± 3.6 | 42404 ± 94 | 25946 ± 18674 | 1461 ± 644 | 1259 ± 505 | 0 | 4 |
| gigatron | 30 | 0 | 10.7 ± 2.5 | 44655 ± 1388 | 23604 ± 21008 | 1919 ± 600 | 1623 ± 452 | 0 | 3 |
| euprava | 36 | 1 | 11.8 ± 6.1 | 22575 ± 2119 | 12058 ± 10117 | 2005 ± 808 | 1645 ± 607 | 0 | 4 |
