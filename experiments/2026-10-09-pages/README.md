# 2026-10-09 — E2: public pages

Six public pages of different kinds, five repetitions each. There is no ground truth, so
this run measures the stability of rules and AI between repetitions on real pages, and,
after labeling, the precision of the AI.

## Setup

- Commit `25c9c55` (branch `fix/experiment-stop`: the runner also stops after a failed
  audit), `gemini-3.5-flash-lite`, effort `medium` (thinking level), prompt and rubric `v1`,
  AI calls at least 15 s apart.
- Targets: https://example.com/ (minimal page), https://www.gov.uk/ (reference of good
  design), https://www.fimek.edu.rs/ (faculty site, cookie banner),
  https://sr.wikipedia.org/wiki/Нови_Сад (long article),
  https://gigatron.rs/mobilni-telefoni-tableti-i-oprema/mobilni-telefoni (web shop
  category) and https://euprava.gov.rs/ (national e-government portal).
- Run on 2026-10-09 from 14:06 to 15:38 (Belgrade time), on the author's Windows laptop.

## What happened during the run

- 30 of 30 runs complete, 31 audits. In repetition 2 of `euprava` one AI call failed after
  the SDK's three attempts with Gemini's "This model is currently experiencing high demand"
  (a temporary overload on Google's side). The runner stopped as designed; after a 20 minute
  pause the same command repeated that slot, and every call succeeded from then on. The
  incomplete audit stays in `runs.csv` with `complete = false`.
- During the last audit Claude Code again stopped the shell around the runner for low
  memory. The runner kept going; this time the browser of the last audit was already
  running, so it finished normally (249 s, the slowest audit of the run).
- 186 AI calls, 185 successful.

## Results before labeling

- **Same input:** byte-identical in all five repetitions only for example.com and the
  Wikipedia article (6 of 6 viewport × heuristic group combinations each). The other four
  pages changed between repetitions (rotating content, prices, banners), so their AI
  instability mixes page changes with the model's.
- **Rules:** mean Jaccard 0.98 over the six pages (from 0.93 on fimek.edu.rs to 1.0), with
  81 to 396 problems per run. The few differences come from page content that changed.
- **Lighthouse:** the performance score varies a lot between repetitions (gov.uk from 78 to
  100, Wikipedia from 67 to 98), so the Lighthouse problems are less stable (Jaccard 0.80);
  accessibility, best practices and SEO scores were identical in every repetition.
- **AI stability** (automatic key: heuristic + element): mean Jaccard 0.27 over the pages,
  from 0.10 (Wikipedia) to 0.60 (example.com), with 1.2 to 11 problems per run. On Wikipedia
  the input was identical every time, so its low similarity is the model's own variance on
  a long page; most problems there appear in only one run (20 of 24).
- **AI calls:** large pages send 22K to 45K input tokens per call, and Gemini's implicit
  cache served 10K to 26K of them on average (the second and third call of a viewport).
  Calls took 3 to 15 s on average. No finding was dropped; 18 findings named a selector
  that was not in the element list and were kept as page-level.
- 207 AI problems to label (`labels.csv`); the precision of the AI follows from the labels.

## Labeling

Labeled on 2026-10-18 by the author, following `docs/decisions.md` ("Labeling scope"): a
random sample of 6 AI problems per page (36 in total; `pnpm experiment label-sample
2026-10-09-pages 6 20261014`, file `label-sample.csv`), copied into `labels.csv` with
`pnpm experiment apply-labels`. The other 171 problems are not labeled.

One sampled problem says that the menu of fimek.edu.rs does not mark the current page. It stays
`valid` under the rule for such findings (`docs/decisions.md`): the menu links lead to other
pages (`/o-nama.html`, `/studije.html`, …).

## Results after labeling

- **Precision:** 35 of 35 judged problems were valid, 1 was `unsure` (fimek.edu.rs: letters
  of a slider subtitle in separate elements, which could not be found on the page). Precision
  1.00, with a 95 % Wilson interval from 0.90 to 1.00; per page the interval is from about
  0.6 to 1.0, because each page has only six labeled problems.
- The sample says how often what the model reports is true; it does not say how much it
  misses, because the public pages have no ground truth.
