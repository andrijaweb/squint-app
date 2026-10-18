# Metrics: 2026-10-07-fixtures

Computed 2026-10-18T12:18:26.390Z by `pnpm experiment metrics` from the exported files; only complete runs count. AI problems labeled: 124 of 267. Definitions: docs/decisions.md.

## Runs

| target | kind | complete runs | audits run |
| --- | --- | --- | --- |
| low-contrast | fixture | 5 | 5 |
| missing-labels | fixture | 5 | 5 |
| heading-structure | fixture | 5 | 5 |
| small-targets | fixture | 5 | 6 |
| type-scale | fixture | 5 | 6 |
| spacing | fixture | 5 | 6 |
| order-form | fixture | 5 | 6 |
| promo-modal | fixture | 5 | 6 |
| product-list | fixture | 5 | 6 |

## Rules on fixtures: precision and recall

Automatic matching (category + element, and the viewport where expected.json names one). Lighthouse findings are not planted issues and are left out.

| target | TP | FP | FN | precision | recall | missed (runs) | extra (runs) |
| --- | --- | --- | --- | --- | --- | --- | --- |
| low-contrast | 5 | 0 | 0 | 1.00 | 1.00 | — | — |
| missing-labels | 20 | 0 | 0 | 1.00 | 1.00 | — | — |
| heading-structure | 10 | 0 | 0 | 1.00 | 1.00 | — | — |
| small-targets | 15 | 0 | 0 | 1.00 | 1.00 | — | — |
| type-scale | 5 | 0 | 0 | 1.00 | 1.00 | — | — |
| spacing | 5 | 0 | 0 | 1.00 | 1.00 | — | — |
| order-form | 0 | 0 | 0 | — | — | — | — |
| promo-modal | 0 | 0 | 0 | — | — | — | — |
| product-list | 0 | 0 | 0 | — | — | — | — |
| **all** | 60 | 0 | 0 | 1.00 | 1.00 |  |  |

## AI findings: labels, precision and recall

Strict precision counts only planted issues as correct, lenient precision any real problem; unsure labels are left out of both, and the 95 % Wilson interval in brackets shows how far a precision from a labeled sample can be off. Recall is over the planted heuristic issues, per run, and only shown once every AI problem of the target is labeled.

| target | problems | labeled | valid | invalid | unsure | precision strict | precision lenient | heuristic issues found | recall |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| low-contrast | 11 | 0 | 0 | 0 | 0 | — | — | — | — |
| missing-labels | 51 | 0 | 0 | 0 | 0 | — | — | — | — |
| heading-structure | 18 | 0 | 0 | 0 | 0 | — | — | — | — |
| small-targets | 25 | 0 | 0 | 0 | 0 | — | — | — | — |
| type-scale | 21 | 0 | 0 | 0 | 0 | — | — | — | — |
| spacing | 17 | 0 | 0 | 0 | 0 | — | — | — | — |
| order-form | 45 | 45 | 45 | 0 | 0 | 0.76 | 1.00 [0.92, 1.00] | 18 / 20 | 0.90 |
| promo-modal | 32 | 32 | 25 | 6 | 1 | 0.58 | 0.81 [0.64, 0.91] | 10 / 10 | 1.00 |
| product-list | 47 | 47 | 47 | 0 | 0 | 0.98 | 1.00 [0.92, 1.00] | 20 / 20 | 1.00 |
| **all fixtures** | 267 | 124 | 117 | 6 | 1 | 0.80 | 0.95 [0.90, 0.98] | 48 / 50 | 0.96 |
| **all pages** | 0 | 0 | 0 | 0 | 0 | — | — | — | — |

## Stability between repetitions

Problems = findings after merging. Jaccard = |A ∩ B| / |A ∪ B| for every pair of runs; severity agreement = share of problems found in at least two runs that had the same severity in all.

| target | checks | runs | problems per run | Jaccard | distinct | in all runs | in one run | severity agreement |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| low-contrast | rules (axe + custom) | 5 | 1.0 ± 0.0 | 1.00 ± 0.00 | 1 | 1 | 0 | 100.0 % |
| low-contrast | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| low-contrast | AI, automatic key | 5 | 2.2 ± 0.8 | 0.57 ± 0.21 | 3 | 1 | 0 | 100.0 % |
| low-contrast | AI, manual clusters | 5 | 2.2 ± 0.8 | 0.57 ± 0.21 | 3 | 1 | 0 | 100.0 % |
| missing-labels | rules (axe + custom) | 5 | 4.0 ± 0.0 | 1.00 ± 0.00 | 4 | 4 | 0 | 100.0 % |
| missing-labels | Lighthouse | 5 | 2.0 ± 0.0 | 1.00 ± 0.00 | 2 | 2 | 0 | 100.0 % |
| missing-labels | AI, automatic key | 5 | 10.2 ± 0.8 | 0.52 ± 0.07 | 21 | 6 | 11 | 30.0 % |
| missing-labels | AI, manual clusters | 5 | 10.2 ± 0.8 | 0.52 ± 0.07 | 21 | 6 | 11 | 30.0 % |
| heading-structure | rules (axe + custom) | 5 | 2.0 ± 0.0 | 1.00 ± 0.00 | 2 | 2 | 0 | 100.0 % |
| heading-structure | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| heading-structure | AI, automatic key | 5 | 3.6 ± 0.5 | 0.63 ± 0.21 | 6 | 2 | 2 | 100.0 % |
| heading-structure | AI, manual clusters | 5 | 3.6 ± 0.5 | 0.63 ± 0.21 | 6 | 2 | 2 | 100.0 % |
| small-targets | rules (axe + custom) | 5 | 3.0 ± 0.0 | 1.00 ± 0.00 | 3 | 3 | 0 | 100.0 % |
| small-targets | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| small-targets | AI, automatic key | 5 | 5.0 ± 1.2 | 0.13 ± 0.13 | 17 | 0 | 12 | 100.0 % |
| small-targets | AI, manual clusters | 5 | 5.0 ± 1.2 | 0.13 ± 0.13 | 17 | 0 | 12 | 100.0 % |
| type-scale | rules (axe + custom) | 5 | 1.0 ± 0.0 | 1.00 ± 0.00 | 1 | 1 | 0 | 100.0 % |
| type-scale | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| type-scale | AI, automatic key | 5 | 4.2 ± 0.8 | 0.29 ± 0.19 | 11 | 0 | 6 | 100.0 % |
| type-scale | AI, manual clusters | 5 | 4.2 ± 0.8 | 0.29 ± 0.19 | 11 | 0 | 6 | 100.0 % |
| spacing | rules (axe + custom) | 5 | 1.0 ± 0.0 | 1.00 ± 0.00 | 1 | 1 | 0 | 100.0 % |
| spacing | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| spacing | AI, automatic key | 5 | 3.4 ± 1.1 | 0.29 ± 0.17 | 9 | 0 | 5 | 100.0 % |
| spacing | AI, manual clusters | 5 | 3.4 ± 1.1 | 0.29 ± 0.17 | 9 | 0 | 5 | 100.0 % |
| order-form | rules (axe + custom) | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| order-form | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| order-form | AI, automatic key | 5 | 9.0 ± 1.2 | 0.60 ± 0.07 | 16 | 6 | 7 | 77.8 % |
| order-form | AI, manual clusters | 5 | 5.8 ± 0.4 | 0.59 ± 0.09 | 11 | 4 | 6 | 60.0 % |
| promo-modal | rules (axe + custom) | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| promo-modal | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| promo-modal | AI, automatic key | 5 | 6.4 ± 1.7 | 0.39 ± 0.16 | 17 | 3 | 12 | 80.0 % |
| promo-modal | AI, manual clusters | 5 | 4.8 ± 0.4 | 0.56 ± 0.15 | 9 | 3 | 4 | 80.0 % |
| product-list | rules (axe + custom) | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| product-list | Lighthouse | 5 | 0.0 ± 0.0 | 1.00 ± 0.00 | 0 | 0 | 0 | — |
| product-list | AI, automatic key | 5 | 9.4 ± 0.5 | 0.55 ± 0.08 | 20 | 6 | 13 | 28.6 % |
| product-list | AI, manual clusters | 5 | 4.2 ± 0.4 | 0.92 ± 0.10 | 5 | 4 | 1 | 25.0 % |

| checks | mean Jaccard over targets |
| --- | --- |
| rules (axe + custom) | 1.00 ± 0.00 |
| Lighthouse | 1.00 ± 0.00 |
| AI, automatic key | 0.44 ± 0.17 |
| AI, manual clusters | 0.50 ± 0.23 |

## Same AI input in every repetition

Viewport × heuristic group combinations whose request text and screenshots were byte-identical in all complete runs.

| target | identical / combinations |
| --- | --- |
| low-contrast | 6 / 6 |
| missing-labels | 6 / 6 |
| heading-structure | 6 / 6 |
| small-targets | 6 / 6 |
| type-scale | 6 / 6 |
| spacing | 6 / 6 |
| order-form | 6 / 6 |
| promo-modal | 6 / 6 |
| product-list | 6 / 6 |

## Lighthouse scores (mean ± sd, min–max)

| target | performance | accessibility | best-practices | seo |
| --- | --- | --- | --- | --- |
| low-contrast | 100.0 ± 0.0 (100–100) | 93.0 ± 0.0 (93–93) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |
| missing-labels | 100.0 ± 0.0 (100–100) | 75.0 ± 0.0 (75–75) | 100.0 ± 0.0 (100–100) | 82.0 ± 0.0 (82–82) |
| heading-structure | 100.0 ± 0.0 (100–100) | 97.0 ± 0.0 (97–97) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |
| small-targets | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |
| type-scale | 99.6 ± 0.9 (98–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |
| spacing | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |
| order-form | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |
| promo-modal | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |
| product-list | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 100.0 ± 0.0 (100–100) | 90.0 ± 0.0 (90–90) |

## Durations in seconds (mean ± sd)

| target | total | capturing | checking | evaluating | merging |
| --- | --- | --- | --- | --- | --- |
| low-contrast | 95.5 ± 1.0 | 16.7 ± 0.2 | 0.0 ± 0.0 | 78.8 ± 1.1 | 0.0 ± 0.0 |
| missing-labels | 97.3 ± 0.9 | 16.7 ± 0.1 | 0.1 ± 0.0 | 80.5 ± 0.8 | 0.0 ± 0.0 |
| heading-structure | 115.1 ± 48.5 | 38.2 ± 48.7 | 0.0 ± 0.0 | 76.8 ± 0.7 | 0.0 ± 0.0 |
| small-targets | 95.9 ± 1.0 | 16.6 ± 0.6 | 0.0 ± 0.0 | 79.3 ± 0.6 | 0.0 ± 0.0 |
| type-scale | 94.8 ± 1.0 | 16.7 ± 0.4 | 0.0 ± 0.0 | 78.0 ± 0.7 | 0.0 ± 0.0 |
| spacing | 95.4 ± 0.6 | 16.4 ± 0.1 | 0.0 ± 0.0 | 78.9 ± 0.5 | 0.0 ± 0.0 |
| order-form | 98.2 ± 1.1 | 16.8 ± 0.1 | 0.0 ± 0.0 | 81.4 ± 1.0 | 0.0 ± 0.0 |
| promo-modal | 97.2 ± 0.6 | 16.7 ± 0.1 | 0.0 ± 0.0 | 80.4 ± 0.5 | 0.0 ± 0.0 |
| product-list | 98.1 ± 1.7 | 16.8 ± 0.2 | 0.0 ± 0.0 | 81.2 ± 1.6 | 0.0 ± 0.0 |

## AI calls (all audits run, also incomplete ones)

| target | calls | failed | seconds | input tokens | cached input | output tokens | reasoning | dropped findings | unknown selectors |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| low-contrast | 30 | 0 | 4.1 ± 0.9 | 2636 ± 41 | 0 ± 0 | 915 ± 346 | 836 ± 337 | 0 | 0 |
| missing-labels | 30 | 0 | 6.8 ± 1.5 | 2587 ± 41 | 0 ± 0 | 1781 ± 479 | 1387 ± 411 | 0 | 0 |
| heading-structure | 30 | 0 | 3.5 ± 1.6 | 2514 ± 41 | 0 ± 0 | 752 ± 556 | 591 ± 471 | 0 | 0 |
| small-targets | 30 | 0 | 4.4 ± 1.7 | 2496 ± 41 | 0 ± 0 | 1049 ± 570 | 899 ± 508 | 0 | 0 |
| type-scale | 30 | 0 | 4.7 ± 1.6 | 2660 ± 41 | 0 ± 0 | 1060 ± 473 | 892 ± 388 | 0 | 0 |
| spacing | 30 | 0 | 3.9 ± 1.2 | 2388 ± 40 | 0 ± 0 | 840 ± 392 | 686 ± 340 | 0 | 0 |
| order-form | 30 | 0 | 6.3 ± 1.4 | 3310 ± 492 | 0 ± 0 | 1603 ± 446 | 1182 ± 429 | 0 | 0 |
| promo-modal | 30 | 0 | 5.2 ± 2.1 | 2964 ± 42 | 0 ± 0 | 1216 ± 636 | 957 ± 592 | 0 | 0 |
| product-list | 30 | 0 | 5.7 ± 1.8 | 3474 ± 534 | 0 ± 0 | 1444 ± 636 | 1001 ± 635 | 0 | 0 |
