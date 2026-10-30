# Devlog

One entry per finished milestone or significant task. Newest at the bottom.

## 2026-09-30 — Milestone 1: walking skeleton

**Goal:** every piece of the system connected end to end, with no real analysis yet.

**Built**

- pnpm monorepo: `apps/web`, `apps/worker`, `packages/db`, `packages/shared`,
  `packages/storage`, `fixtures`, `scripts`, `docs`. Shared TypeScript, ESLint and
  Prettier config.
- Docker Compose with Postgres 18.6 and Redis 8.10.2 (pinned), Redis with
  `noeviction` as BullMQ requires.
- Drizzle schema and first migration: Better Auth tables plus `audits`, `audit_stages`,
  `findings`, `ai_runs`. Enums come from `packages/shared`; two CHECK constraints
  enforce severity 1–4 and "AI finding ⇔ has `ai_run_id`".
- Zod schemas for audit status and stages (with `canTransition`), job payload, URL
  input and `Finding`.
- `StorageProvider` interface with `LocalStorage` (local disk, path-traversal-safe keys)
  and a web route that serves files only to the audit owner.
- Better Auth with email + password: register, log in, log out, protected pages.
- Queue round trip: dashboard form → `POST /api/audits` → BullMQ → worker runs a no-op
  pipeline through every stage (6 simulated substeps in `evaluating`) → progress page
  polls every 2 s and shows the stage list, substep counter and elapsed time.
- Fixture `low-contrast` with one planted issue (2.32:1 text contrast) and
  `pnpm fixtures:serve`.
- Vitest with 25 tests (status transitions, URL validation, Finding invariants,
  LocalStorage, progress step states).

**Problems and how they were solved**

- **Temperature 0 is not possible.** Current Claude Sonnet models return 400 for a
  non-default `temperature` and think adaptively, so `effort` matters. Replaced the
  "temperature 0" rule with recording the full generation config (model, effort,
  temperature when supported) in `ai_runs`. See decisions.md.
- **MinIO disappeared.** Its images were removed from Docker Hub on 2026-09-11 and
  quay.io stopped anonymous pulls on 2026-09-24. Switched to local disk storage behind
  a `StorageProvider` interface. See decisions.md.
- **Newest tooling does not fit together.** TypeScript 7 is outside `typescript-eslint`'s
  peer range, and `eslint-config-next` does not support ESLint 10 while ESLint 9 is end
  of life. Used TypeScript 6 and ESLint 10 with the Next.js and React Hooks plugins
  directly.
- **Better Auth packaging changed.** `@better-auth/cli` is deprecated; the CLI is now the
  `auth` package (`auth@1.7.7 generate`). The generated schema was produced in a scratch
  folder first (the web auth config did not exist yet) and later regenerated from
  `apps/web/src/lib/auth.ts`; both outputs were identical.
- **Next.js reads `.env` only from `apps/web`.** The root `.env` is loaded in
  `next.config.ts` with `process.loadEnvFile`. Verified with a temporary route in both
  `next dev` and `next build` + `next start`.
- **Relative storage path differs per app.** Web runs in `apps/web`, the worker in
  `apps/worker`, so `./.data/storage` would point to two folders. `createStorage` resolves
  relative paths from the repository root (the folder with `pnpm-workspace.yaml`).
- **Postgres 18 image moved its data folder** to `/var/lib/postgresql/18/docker`; the
  volume is mounted at `/var/lib/postgresql`, not `.../data` as in older guides.
- **`z.httpUrl()` rejects `localhost`,** which fixtures need. Used `z.url()` with the
  http(s) protocol and hostname regexes instead.
- **BullMQ 6 no longer bundles ioredis.** It loads it lazily when a connection is given
  as options, so `ioredis` 5.11.1 (the version BullMQ 6.3.10 is tested with) is a direct
  dependency of web and worker.
- **Creating an audit hung for 60 s+ with Redis down.** `Queue.add` waited in ioredis's
  offline queue. Set `enableOfflineQueue: false` for the web-side queue (as the BullMQ
  production guide recommends); the API now answers 503 immediately and marks the audit
  failed.
- **`next dev` writes `AGENTS.md` and `CLAUDE.md` into `apps/web`** (new in Next.js 16.3)
  pointing coding agents to the docs bundled in `node_modules/next/dist/docs/`. Kept
  and committed; these bundled docs were used for the Next.js APIs in this milestone.
- **A commit with a type error.** The fixture server was committed while the root
  `tsc` check failed, because the shell command did not stop on that error. Fixed in a
  follow-up commit; since then every commit is preceded by a check that stops on
  failure.

**Verified by hand:** register, log in, log out; protected pages redirect; audit
`queued → capturing → checking → evaluating (0/6 … 6/6) → merging → done` with stage
durations stored; `NOOP_FAIL_AT=evaluating` shows the failed stage and error; other
users get 404 for someone else's audit and files; path traversal on the file route
returns 404; Redis outage returns 503; the worker resumes after Redis restarts; fresh
clone setup from the README.

**Open for later:** the fixture is meant to contain exactly one issue, which will be
confirmed with axe-core in the rules milestone; SSRF protection for the deploy
milestone.

## 2026-10-03 — Milestone 2: capture

**Goal:** replace the placeholder capture stage with a real one.

**Built**

- Capture stage in `apps/worker/src/capture`: one Chromium per audit (Playwright 1.63.0,
  pinned), a fresh context per viewport (1440, 768, 390 px), page load with timeout,
  scroll for lazy content, full-page screenshot, up to 8 viewport-height segments and a
  DOM summary of visible elements. Warnings for cookie banners, truncated pages, too
  many elements, network not idle and horizontal overflow.
- `captures` table (one row per viewport) and migration `0001_captures`.
- Capture input/output and DOM summary schemas in `packages/shared`.
- Progress shows "Snimam stranicu (1/3 … 3/3)"; the audit page shows the three
  screenshots with their warnings as soon as the capture stage finishes (served through
  the access-checked file route via `StorageProvider.getReadUrl`).
- The fixture server became a function (`scripts/fixture-server.ts`) that Vitest starts
  once per run (`globalSetup` + `inject("fixturesUrl")`).
- `pnpm install` now also installs Chromium (`postinstall` in `apps/worker`).
- 9 integration tests with a real browser: the low-contrast fixture at all viewports
  (status, PNG sizes, segment count, `#pricing-note` measured as `#aaaaaa` on `#ffffff`
  at 16/24 px), selector uniqueness, segment content, the segment limit, warnings,
  color normalization, hidden elements, HTTP 404 and an unreachable host.

**Problems and how they were solved**

- **`__name is not defined` inside `page.evaluate()`.** tsx (esbuild with names kept)
  rewrites named functions to call a `__name()` helper that does not exist in the page.
  Moved the browser code to a plain JavaScript file, type-checked with `// @ts-check`,
  and evaluate it as a string. Recorded in decisions.md.
- **Playwright does not document what `clip` means together with `fullPage`.** A test
  page with red/green/blue 900 px bands showed that the clip is relative to the top of
  the page; the segment test now guards this.
- **Computed colors are not always `rgb()`.** Modern CSS (and Tailwind 4) uses `oklch()`,
  which `getComputedStyle` keeps. Colors are painted on a 1×1 canvas and read back as
  sRGB bytes. A side effect: 50 % black over white becomes `#7f7f7f`, because alpha is
  stored as 128/255, which is also what the browser renders.
- **Test pages as `data:` URLs need `charset=utf-8`**, otherwise "kolačići" turns into
  mojibake and the cookie-banner check (correctly) does not match.
- **`next dev` stopped picking up changes** after `pnpm install --force` replaced
  `node_modules` under the running server; a restart fixed it.

**Measured on real pages:** example.com is captured in about 9 s; a long Wikipedia
article in about 22 s (8 segments per viewport, around 1,100 elements, about 4.8 MB of
files per audit).

**Open for later:** whether the rules stage reuses the captured pages or loads them
again (needed for axe-core and Lighthouse) is decided in the rules milestone.

## 2026-10-03 — Milestone 3a: rules

**Goal:** real findings from deterministic checks. (Lighthouse follows in 3b.)

**Built**

- axe-core 4.13 runs in the capture stage on the loaded page (in an isolated world, see
  below), limited to WCAG 2.1 A/AA tags. A compact report (violations, element positions,
  engine version) is stored per viewport; new column `captures.axe_report_key`.
- DOM summary extended with heading levels, an "inline in text" flag for controls, and a
  histogram of spacing values.
- Rules as pure functions in `apps/worker/src/rules`: axe violations, touch targets
  (390 px), multiple h1, skipped heading levels, type scale, spacing scale. Thresholds in
  `config.ts`, Serbian report text in `texts.ts`.
- The checking stage reads stored captures, runs the rules, validates every finding with
  Zod and stores them (`source = rule`).
- Five new fixtures (`missing-labels`, `heading-structure`, `small-targets`,
  `type-scale`, `spacing`) next to `low-contrast`, and `fixtureExpectationSchema` for
  their `expected.json`.
- The audit page lists findings grouped by kind of problem, most severe first, with the
  affected elements and viewports.
- Tests: 15 rule unit tests on hand-made summaries, 6 fixture tests, 9 plural-form tests.

**Results on the fixtures:** every fixture gives exactly its planted issues (precision
and recall 1.0 on all six). axe-core confirmed that `low-contrast` has only its one
planted issue (2.32:1), which was still open from milestone 1.

**Problems and how they were solved**

- **`@axe-core/playwright` refuses pages from `browser.newPage()`** ("Please use
  browser.newContext()"). The capture already uses a context per viewport; only a quick
  check script had to change.
- **Zod 4 cannot `.omit()` a schema with refinements.** The Finding fields became a base
  object; `findingSchema` adds the cross-field checks and `ruleFindingSchema` omits the
  IDs from the base.
- **Headings with their text in child elements were missing** from the DOM summary
  (`<h2><span>…</span></h2>` has no own text). Headings are now always included, with
  their full text.
- **Real pages produce many tiny spacing values** (0.1 px, 1 px, browser defaults on form
  controls). Values under 4 px are ignored and the rest rounded to whole pixels.
- **Wikipedia produced 252 findings** (176 small touch targets on the phone layout). The
  list is grouped by kind of problem with the elements folded away; deduplication and
  prioritizing stay in the merge stage.
- **`docker compose exec` inside a `while read` loop ate the loop's input**, so only the
  first audit was printed while checking results. Fixed with `< /dev/null`; noted here
  because it looked like missing data.

**Measured on real pages:** example.com gives one finding (the "Learn more" link is
20 px high on a phone); a long Wikipedia article gives 252 findings in 8 categories.

**Found while testing:** a non-existent domain showed the raw browser error on the
audit page. Errors now carry a code (`audits.error_code`, migration 0003) and the page
shows a Serbian message for it, with the technical text folded away. Writing the test
for a refused connection showed that Chromium blocks port 1 itself
(`net::ERR_UNSAFE_PORT`): the earlier test only checked the message format, so it had
never really tested a refused connection. It now uses a free port nobody listens on.

**Found while testing on fimek.edu.rs:** the capture failed with an unreadable message
(`Capture at 1440px failed: [` — the first line of a Zod error). The site loads MooTools,
which replaces `Array.from`; our DOM script runs with the page's built-ins and produced
garbage. Fix: all page scripts and axe-core now run in a CDP isolated world (own
built-ins, same DOM), and Zod errors are written as one readable line. The comparison
was the most surprising result so far: with the page's built-ins, axe-core had _silently_
missed 10 contrast and 6 link-in-text-block violations on that site. A regression test
replaces `Array.from`, `Map.prototype.entries` and `JSON.stringify` in the page and
checks that the capture is unaffected.

**Open for later:** Lighthouse (3b); merging duplicates across viewports and
prioritizing (merge milestone); the 2.5.8 spacing exception for touch targets.

## 2026-10-03 — Milestone 3b: Lighthouse

**Built**

- Lighthouse 13.5 runs as step 4 of 4 of the capture stage, in the capture's Chromium
  (launched with a free remote debugging port), with Lighthouse's default mobile settings
  and Serbian audit titles. A compact report goes to storage; scores and errors go to the
  new `lighthouse_runs` table (migration 0004).
- A rule turns categories below 90 into page-level findings (severity 3 below 50) that
  name the three weakest weighted audits.
- The audit page shows the four scores in Lighthouse's colors, with a note that scores
  vary between runs.
- Tests: Lighthouse integration test (progress 0/4 … 4/4, report contents, the planted
  contrast issue appears among the failing accessibility audits), a test that a failed run
  returns an error report instead of throwing, and unit tests for the rule.

**Problems and how they were solved**

- **`z.record()` with enum keys requires every key in Zod 4**, but a failed Lighthouse run
  has no scores. Switched to `z.partialRecord()`.
- **The fixture ground-truth test would have grown by about two minutes** and failed on
  category scores that are not planted issues. `runCapture` got a `lighthouse` option;
  the fixture and capture tests turn it off, and Lighthouse has its own test.
- **`pnpm dev` hung the worker** (found while testing): audits stayed in "Čeka u redu".
  At first this looked like a stale process after installing Lighthouse, but it was
  reproducible: the worker process was alive and idle with no connections at all. Bisecting
  showed it happened only with `pnpm --parallel … dev` (`tsx watch`), never with plain
  `tsx`, `pnpm exec` or a single `pnpm --filter … dev`; on `main` (no Lighthouse) the
  same command worked. Every module loaded fine on its own, and loading Lighthouse lazily
  only moved the hang to the Lighthouse step. The exact cause was not found; Lighthouse now
  runs in its own plain Node process with stdin closed and a 90 s timeout, which fixed it
  and is more robust anyway (decisions.md). Side lesson: in this Windows setup `kill` from
  Git Bash did not stop native Node processes; 33 stray test processes had piled up and
  had to be stopped with PowerShell.

**Measured:** Lighthouse adds about 8–10 s per audit (example.com: performance 100,
accessibility 96, best practices 100, SEO 80). The performance score of example.com was
0.97 in one run and 1.0 in the next, which is the known run-to-run variability.

**Found while testing on blic.rs:** the capture timed out at 768 px waiting for the
`load` event, which ad-heavy pages reach late or never (measured: `load` after 2–24 s,
2,000+ requests on the phone layout, while the document was ready after about 1 s). The
capture now continues after DOMContentLoaded plus at most 15 s and records a
`page-load-incomplete` warning (migration 0005 makes `captures.load_ms` nullable).
Lighthouse then hit its 90 s limit; with `maxWaitForLoad: 30 s` it finishes in about 70 s
with a "loaded too slowly" warning, which is now stored and shown (migration 0006). A
whole blic.rs audit takes about 2.5 minutes. Its best-practices score was 54 in one run
and 35 in the next.

## 2026-10-04 — Milestone 4: AI heuristic evaluation

**Built**

- Prompt and rubric v1 (`apps/worker/src/evaluate/prompts/v1/`): Nielsen's 10 heuristics
  with what can be judged from screenshots of one page, Nielsen's severity scale (1–4),
  three heuristic groups. A manifest of SHA-256 hashes and a test keep used versions
  frozen; the folder is excluded from Prettier.
- The evaluating stage: for 1440 and 390 px, every captured segment plus a list of up to
  400 visible elements; three calls per viewport, one per heuristic group, in sequence
  so the shared prefix is read from the prompt cache. Structured output via the AI SDK
  (`Output.object`, Zod), each finding checked on its own, unknown selectors downgraded to
  page-level findings.
- Every call goes to `ai_runs` (migration 0007 adds provider, viewport, heuristic group,
  the text sent and the screenshot keys, the full usage object, finish reason, duration
  and the number of dropped findings), also when it fails. A failed call does not fail
  the audit.
- `AI_PROVIDER=mock` (default) runs the AI SDK's mock model with one marked demo finding
  per call; `AI_PROVIDER=anthropic` calls Claude (`AI_MODEL`, `AI_EFFORT`,
  `ANTHROPIC_API_KEY`, checked at worker startup).
- The audit page lists AI findings with heuristic, viewport and element, the model,
  effort and prompt version, a demo notice for mock runs and a notice when calls failed.
- Tests: request building (element filter and order, one cache breakpoint before the
  task), finding checks (dropped and downgraded findings), failed calls (invalid JSON,
  thrown API error), the demo model, the prompt manifest, and the exact request the
  Anthropic provider sends, captured with a fake `fetch` (effort and JSON schema in
  `output_config`, images, one `cache_control`, no temperature), so the real API path is
  checked without credits.

**Problems and how they were solved**

- **The raw response was null.** AI SDK 7 drops the provider's response body by default
  to save memory; `include: { responseBody: true }` brings it back. The body also moved
  from `result.response` to `result.finalStep.response`. Found by the unit test that
  checks what goes into `ai_runs`, before any real call was made.
- **Forced tool use is rejected by Sonnet 5.5**, which is how structured output used to be
  done. Checked in the provider source that the AI SDK 4.0.71 Anthropic provider uses
  `output_config.format` for this model instead, and covered it with the fake-`fetch`
  test.
- **`RuleFinding` was the wrong name** once AI findings used the same draft type; renamed
  to `FindingDraft`.
- **True-only UI applied to AI text as well:** the first version said "the AI model
  evaluated the screenshots" also in demo mode and when every call had failed. The
  sentence is now shown only when a real model answered.

**Checked end to end** (no API credits yet): with the mock, an audit of the
`small-targets` fixture stored 6 runs and 6 demo findings, each with a valid selector and
bounding box. With `AI_PROVIDER=anthropic` and `ANTHROPIC_BASE_URL` pointed at a closed
local port, all 6 calls failed after the SDK's 3 attempts, were stored with their error,
and the audit still finished with its rule findings.

**Not done yet:** a run against the real model. Estimated cost per audit with Sonnet 5.5
($2 / $10 per MTok input / output, cache reads $0.20, cache writes 1.25× input), for the
worst case of 8 segments and 400 elements per viewport (about 31k input tokens for
desktop, 21k for phone) and 3–5k output tokens per call: roughly $0.20–0.50, more than half
of it output (thinking) tokens. To be replaced by measured usage from `ai_runs` once
credits are bought. The duration with the real model is not measured yet either; six calls
in sequence will likely add a few minutes per audit.

## 2026-10-04 — Switch of the AI evaluation to Gemini

**Built**

- The Google provider (`@ai-sdk/google` 4.0.87) replaces the Anthropic one. `AI_PROVIDER`
  is `google | mock`, `AI_EFFORT` maps to Gemini's `thinkingLevel`, image resolution is
  pinned to `HIGH`, and the provider options are stored in `ai_runs.request`.
- Calls are spaced by `AI_MIN_CALL_INTERVAL_MS` (default 15 s) for the free-tier
  per-minute limits.
- The fake-`fetch` test now checks the Gemini request: JSON schema, thinking level, image
  resolution, the images as inline data, no temperature.

**Checked against the real API** (free tier): the key from AI Studio lists the models
through the same `x-goog-api-key` header the AI SDK uses, so the new "auth keys" work
without changes. An audit of the `small-targets` fixture with `gemini-3.5-flash-lite` took
85 s (capture 22 s, AI stage 62 s, mostly the spacing). Each call had about 2,500 input
tokens (one short screenshot and a small element list) and took 1.4–7.5 s. Three calls
returned three findings in Serbian, each with a selector from the element list (the site
name is not a link to the home page, seen at both viewports; the carousel has no position
indicator); the other three returned an empty list, which the prompt allows. No tokens were
read from the cache, as expected below 4,096 tokens.

**Problems and how they were solved**

- **The free tier ruled out the planned model:** Flash models allow 20 requests a day,
  i.e. 3 audits. Switched the default to Flash-Lite (500 a day) and recorded the limits
  with their date (decisions.md).
- **Requests on long pages are bigger than estimated,** which made the first spacing
  (12 s) too tight; see the measurement below. Raised the default to 15 s.

**Measured on a long real page** (https://www.fimek.edu.rs, cookie banner detected): the
audit took 201 s (capture 59 s, AI stage 140 s) and produced 155 rule findings and 10 AI
findings. Desktop: 6 segments, 46.7K input tokens per call; phone: page 12,745 px tall,
truncated to 8 segments, 36.6K tokens. The element list, not the images, is most of it: on
desktop about 38K tokens for 400 elements with long CSS selectors, against 6.7K for the
six screenshots (1,120 tokens each). Implicit caching worked: the second and third call of
each viewport read 44.5K (desktop) and 32.3K (phone) tokens from the cache. Calls took
12–47 s with 0.9–2K thinking tokens. One finding named a selector that was not in the
element list (`nav > ul`) and was correctly kept as page-level. The AI findings were
plausible on inspection (search field with placeholder only, cookie banner without a
reject option and in English, menu hidden behind an unlabeled icon on the phone, no
current-page marker in the navigation); their accuracy is for the experiment to measure.

## 2026-10-06 — Milestone 5a: merge and report view

**Built**

- Migration 0008: `findings.duplicate_of_id` (self FK) and `findings.priority` (1 = high …
  3 = low), with CHECKs for the range and "a duplicate has no priority". Deleting an audit
  still cascades through findings that point to each other (checked in a rolled-back
  transaction).
- `merge/merge-findings.ts`, a pure function: same source + category + selector = one
  problem, the most severe finding is primary, the others are marked as duplicates (never
  deleted); priority from severity and frequency (decisions.md). The merging stage replaces
  the last placeholder (`noop-stages.ts` is gone); it reads which checks ran where from
  `captures` and the successful `ai_runs` and writes all results in one transaction.
- `ruleCheckedViewports` next to `runRules`, which decides where each rule runs; a test runs
  every custom rule once and checks that each is known to run at one viewport.
- Report view: a summary table (problems per priority and source) and one list ordered by
  priority, rule problems grouped by kind, AI problems one by one, each with its source,
  severity, viewports and recommendation. The AI model, prompt version, demo notice and
  failed calls are shown in the report too. Audits made before the merge keep the old view.
- Tests: 9 merge tests, 4 report tests, the rule test above and a Finding schema test
  (112 in total).

**Problems and how they were solved**

- **"High priority" meant almost everything.** The planned rule gave +1 when a problem
  showed at every viewport its check ran at. Running the new merging stage on stored audits
  (inside a transaction that was rolled back, so old data stayed untouched) showed that this
  is always true for checks that run at one viewport: 192 of 224 problems on Wikipedia were
  high priority, 176 of them touch targets. The +1 now needs a check that ran at more than
  one viewport; Wikipedia went to 16 high / 179 medium / 29 low (decisions.md).
- **`Priority` was typed as `number`**, because `z.int().min(1).max(3)` infers `number`, so
  `Record<Priority, …>` lookups were possibly undefined. `z.literal([1, 2, 3])` gives
  `1 | 2 | 3`.
- **Port 3000 was taken by another project's dev server**, so `next dev` moved to 3002 and
  the test script logged in on the wrong app (it stopped at a missing password field, nothing
  was sent). Ran the web app with `PORT=3002` and a matching `BETTER_AUTH_URL`.

**Measured:** the merge on stored audits: fimek.edu.rs 165 findings → 138 problems (27
duplicates), Wikipedia 259 → 224. The merging stage takes 39 ms on a fixture and 0.5 s for
259 findings (one UPDATE per finding). End to end with the demo model: the `missing-labels`
fixture gives 20 findings → 9 problems (four axe problems at all three widths and three demo
AI problems at both), Wikipedia takes 59 s in total. The viewports per problem are
informative in themselves: on fimek.edu.rs 11 unnamed links exist only at 1440 and 768 px
(the desktop menu) and 5 contrast problems only at 390 px.

## 2026-10-06 — Milestone 6a: experiment tooling

**Goal:** a reproducible way to run the same pages many times and measure precision, recall
and stability of the findings. (The experiment runs themselves are milestone 6b.)

**Built**

- Migration 0009: an `experiments` table (name, plan, configuration with the git commit and
  AI settings) and `audits.experiment_id` + `audits.rep`, both set or both null.
- `pnpm experiment run <name>` (`apps/worker/src/experiment/`): reads
  `experiments/<name>/plan.json`, serves the fixtures on a fixed port and calls `runAudit()`
  for every repetition that has no complete run yet, repetition by repetition, in its own
  process (no queue). It stops after an audit with a failed AI call; running it again
  continues. Refuses to start with uncommitted code, with a changed plan, AI settings or code
  when continuing, with the demo model under a real experiment name, and while another audit
  runs.
- `pnpm experiment export <name>`: `experiment.json`, `runs.csv`, `findings.csv`,
  `ai-runs.csv`, raw model responses, the fixtures' `expected.json`, the prompt version and
  `labels.csv` for labeling, written once and never overwritten. Every AI call gets a hash of
  its input.
- `pnpm experiment metrics <name>`: precision and recall of the rules on fixtures, precision
  and recall of the AI from the labels, stability (pairwise Jaccard, problems in every run,
  severity agreement) per target and kind of check, Lighthouse score spread, durations and AI
  call statistics, into `metrics.json` and `metrics.md`.
- `expected.json` issues can carry a `heuristic`: such issues are for the AI, and the fixture
  test requires the rules to ignore them.
- `experiments/README.md` with the steps and the labeling criteria; metric definitions in
  decisions.md.
- Tests: slot planning, CSV writing and reading, problem keys, metrics (Jaccard, stability,
  rule matching, labels, AI precision and recall), the plan schema (35 new, 147 in total).

**Problems and how they were solved**

- **Keeping the developer's setup on the demo model.** Web, worker and experiment share the
  root `.env`. The experiment script passes `--env-file` twice (`.env`, then
  `.env.experiment`); a scratch test confirmed that in Node 24 the later file wins and real
  environment variables win over both, so `AI_PROVIDER=google` in `.env.experiment` affects
  only the experiment.
- **Which files count as code.** Results must come from a known commit, but plans, results,
  docs and the redesigned web app change during the experiment. The check uses git pathspecs
  that exclude them; `:(exclude,glob)*.md` matches only top-level Markdown files, which was
  confirmed with temporary files, because the prompts' `system.md` must still count.
- **Testing the stop after a failed AI call without calling Google.** The Google provider has
  no environment variable for its base URL. Node 24's `NODE_USE_ENV_PROXY=1` with
  `HTTPS_PROXY` pointing at a closed local port made every call fail with a refused
  connection, without anything leaving the machine. The run stopped after the first audit,
  and the second attempt at the same repetition was the last. This test caught a misleading
  message ("will be run again" after the last attempt).
- **jsonb does not keep key order,** so the stored plan is compared with the file by deep
  equality, which ignores key order.
- **Labeling tool.** Excel with Serbian regional settings expects `;` as the CSV separator and
  reads UTF-8 without a BOM as the local code page (č, ć, š, ž, đ break). Google Sheets
  imports and downloads plain UTF-8 comma CSV, so the files stay standard.

**Verified with the demo model** (dry run, 2 fixtures × 2 repetitions): every repetition
complete, about 18 s per audit (almost all of it capture with Lighthouse); rule precision and
recall 1.0; the AI input of every call was byte-identical across repetitions (same SHA-256),
so on fixtures any difference in AI findings will come from the model alone. Export refuses a
second export and an unfinished experiment; metrics accept a labels file with reordered
columns and CRLF line endings and report invalid labels with their row numbers.

**Smoke test with Gemini** (2026-10-07, `experiments/2026-10-07-smoke/`, the `order-form`
fixture once): 101 s, 6 of 6 calls, 10 AI problems, and the labeling hint points to all four
planted issues. The same problem often came under several heuristics (the placeholder-only
field as H4, H5 and H6), which the merge keeps apart; this is what the manual clusters are
for. It also showed that the metrics printed an AI recall of 0 before anything was labeled;
recall is now shown only once every AI problem of a target is labeled.

**Pre-flight of the public pages** with the demo model: all six load. Audits took 18–71 s
without the AI stage; the Wikipedia article hits the element limit (1,500) and the height
limit at every width, four sites show a cookie banner, and the Lighthouse performance score
ranged from 18 (eUprava) to 100.

**Other:** generated experiment files are excluded from Prettier, because `pnpm format`
would otherwise reformat raw results and the copied prompt files. The experiment account
was registered through the Better Auth sign-up endpoint, which first failed with a 500
because the database containers were not running after a restart.

## 2026-10-07 — Redesign: design system and login and register screens

**Goal:** a design system for the whole app and the first two screens built with it.

**Built**

- Layout direction for the app (decisions.md): a single-purpose tool, no sidebar.
- A brief for Claude Design (`design-brief.md`) with the hard rules taken from Squint's
  own thresholds; the chosen direction (evergreen + dry sage, dark brand panel) came back
  as an HTML handoff and was reviewed against the brief.
- Tokens in `globals.css`: sage-tinted neutrals, evergreen brand, meaning colors (danger,
  warning, success, neutral) that replace the hardcoded Tailwind colors in later screens,
  radius by role. Unused shadcn tokens (sidebar, charts, the old dark theme) removed.
- Restyled `Button`, `Input`, `Label` (44 px, scale spacing, solid focus outline); new
  `PasswordInput`, `FormError`, `Logo`, `AuthPanel`. The unused `Card` was removed.
- Login and register: brand panel with a sketch of a page with three problems marked on
  it, form with Serbian validation before the request (`lib/auth-validation.ts`, tested),
  a sending state and a show/hide password button. Pages have their own titles.
- After a review with the author: a logo of two squinting eyes (the name comes from the
  "squint test"; also the tab icon), and panel copy in plain words for people who audit
  their clients' sites (decisions.md).

**Problems and solutions**

- **Our login page would have failed our own spacing rule.** The illustration shows a
  "Razmak 13 px" problem with a real 13 px gap; with it the page had 9 distinct spacing
  values (limit 8). The gap is now a 13 px wide element: Squint counts margins, paddings
  and gaps, not widths.
- **An `auto` margin is a measured pixel value.** `mt-auto` to push the illustration down
  would have added an arbitrary spacing value; `justify-between` does the same without a
  margin.
- **`outline-none` hides the focus outline in Tailwind 4.** It sets the outline style to
  `none`, so a later `focus-visible:outline-2` draws nothing. The components no longer use
  it.
- **Serbian letters loaded late.** `next/font` preloads only the listed subsets, and the
  app listed only `latin`; č, ć, đ, š and ž are in `latin-ext`.
- **A stale error message.** After a failed submit, the error stayed while the user fixed
  the field. Any edit of the form now clears it.
- **The show/hide button covered the field's border.** It was 44 × 44 px, as tall as the
  field, so its hover background and focus outline sat on the border. The button keeps
  the 44 px target but is invisible; the background and an inset outline are drawn on a
  36 px square inside it.
- **New Tailwind classes missing in `next dev`.** After a change to a `.tsx` file only,
  the dev server kept serving the old CSS, so new classes (`size-9`, `group-hover:…`) had
  no effect, while the HTML already used them. Touching `globals.css` did not help;
  changing its content did. A production build is not affected.

**Checked:** typecheck, lint and tests pass. Screenshots at 1440, 1024 and 390 px; in the
browser, the pages measure 5 font sizes, 8 spacing values, one h1, and the only targets
under 44 px are the links inside a sentence. A Squint audit of the login page itself waits
until the experiment run is finished (only one worker may run during it).

## 2026-10-08 — Redesign: start page, account menu and settings

**Built**

- Header with the logo and an account menu (avatar with initials; settings, sign out),
  on shadcn's `DropdownMenu` (Base UI), cut down and restyled to 44 px items.
- Start page: new-audit form on the dark brand band with a live preview of the typed
  address; the list of audits as a table (from 1024 px) or cards, with search, status
  filter (with counts) and pages of 10, all in the address; per row a `⋯` menu with
  "run again" and "copy address".
- `listAudits`: one page with problems per priority, plus the counts per filter.
- Settings: change the name, change the password (signs out other devices).
- Pure helpers with tests (`lib/audit-list.ts`): reading the address parameters,
  building links, escaping LIKE wildcards, initials, "Danas / Juče / 3. okt" dates in the
  Belgrade time zone, splitting and decoding URLs (Cyrillic paths).

**Problems and solutions**

- **Clickable rows failed our own touch-target rule.** Each row is clickable through the
  `::after` of its link, but Squint (like axe) measures the link element, which was the
  24 px host line. The link now holds the host and the path together: 44 px.
- **Invisible focus on the dark band.** The evergreen focus outline and button vanish on
  the evergreen surface; the band uses a sage button variant (`onBrand`) and a sage focus
  outline on the field.
- **Menu highlight too faint for keyboard users.** The muted background of a highlighted
  item is 1.1:1 against the menu, so keyboard focus also draws the outline.
- **Testing without starting real audits.** The experiment's worker shares the queue, so
  creating audits through the app could have run them with Gemini. The test account got
  copies of existing audits directly in the database (no jobs), and was deleted after
  the check.
- **Changing the password revoked the test session.** With `revokeOtherSessions` the
  saved browser session of the test stopped working, which is the intended behavior; the
  test logs in again with the new password.
- **No conflicts with the experiment branch.** That branch adds `gt` and `inArray` to the
  export line of `@squint/db`; the list query uses `sql` for the `in (...)` and `ilike`
  conditions instead of touching that line.
- **Filters and pages jumped to the top of the page** (found by the author). A Next.js
  `<Link>` scrolls to the top of the page when the top is out of view, which put the
  new-audit form on screen after every filter click; the search, a plain GET form,
  even reloaded the whole page. Filters and the search (now `next/form`) keep the scroll
  position (`scroll={false}`); previous/next go to `#audits`, the list heading, because
  the new page starts there.
- **Search needed Enter, and Base UI warned after each search** (both found by the author).
  The field took its default value from the address, and Base UI warns when an
  uncontrolled field's default value changes. The field is now controlled and searches
  after a 300 ms pause in typing (`router.replace`, so typing adds no history entries).
  A search the field sent itself never overwrites letters typed while it was on its way;
  a change from elsewhere (clear button, back) is shown in the field.

**Checked:** typecheck, lint and 76 tests pass. In the browser at 1440, 1024 and 390 px:
5 font sizes, 8 spacing values, one h1, no horizontal scroll, no targets under 44 px on
the phone; search, filter, pages, copy, row click, renaming and both password cases
(wrong current password, success) work.

## 2026-10-08 — Redesign: audit page

**Built**

- One client view (`AuditView`) that polls every 2 s as before and shows one of four
  states: running, failed, the report, or the old lists for audits made before the merge
  stage. A header with the site, its address, when it ran and how long it took, and
  "Ponovo analiziraj".
- Running: the steps with measured durations and the current substep, the elapsed time,
  and the screenshots and Lighthouse scores once they are stored.
- Failed: the failed step, the error in plain words, "Pokušaj ponovo", technical details.
- Report: three priority cards and the Lighthouse scores, then problems grouped by priority
  with filters for priority and source, next to the screenshot viewer, then how the report
  was made (model, effort, prompt and rubric versions, AI calls, notes from the capture).
- Pure helpers with tests: placing a stored element position on a screenshot
  (`lib/screenshot-boxes.ts`), the device to show, step durations, the positions of a
  problem's elements on every device (duplicates included), the long date format.
- Starting an audit is one helper (`lib/start-audit.ts`) used by the start page, the row
  menu and the audit page.

**Problems and solutions**

- **Boxes and scrolling were wrong right after switching device.** When an image's `src`
  changes, the browser keeps showing the previous image until the new one has loaded (the
  HTML spec's "current request"), and the previous image's size wins over the `width` and
  `height` attributes. For a moment the container had the proportions of the desktop
  screenshot, the boxes (in percent of it) were in the wrong place, and the frame scrolled to
  a target computed on that height: it stopped at 1082 px instead of 4699 px. The container
  now takes its proportions from the stored capture size (`aspect-ratio`), the image fills
  it, and each device gets a new element (`key`). Found by an automated check, not by eye:
  it worked whenever the image was cached.
- **A click on a device did nothing** for a problem that has no elements there: the
  automatic choice (move to a device where the problem is visible) overrode the click. The
  click now wins for the problem it was made on.
- **The frame scrolled to the bottom of the page** for a problem whose first listed element
  was there. Boxes are now sorted from the top, and the frame scrolls to the highest one.
- **`<summary>` failed our own touch-target rule.** Squint counts it as interactive, and
  "Tehnički detalji" was 20 px tall. It gets `py-3` (44 px); `display: flex` would also work
  but removes the disclosure triangle. The "AI" filter button was 37 px wide (`min-w-11`).
- **Testing without running audits:** as on the start page, a test account got copies of
  existing audits (one turned into a running audit with made-up stage times, one failed
  audit), deleted after the check. The worktree has no storage folder of its own, so the dev
  server pointed `STORAGE_LOCAL_DIR` at the main checkout's.

**Checked:** typecheck, lint and 99 tests pass. A Playwright script opened every problem on
two real audits (euprava.gov.rs, sr.wikipedia.org) on all three devices and compared every
drawn box with the stored position (centre and size within 1.5 px): 419 boxes on the first
run, all correct; after the fix the frame stops exactly at its target. At 1440 and 390 px:
5 or 6 font sizes, 7 spacing values, one h1, no horizontal scroll, no targets under 44 px on
the phone, no console errors.

## 2026-10-18 — Milestone 6b: running and labeling the experiments

**Done**

- E1 (`experiments/2026-10-07-fixtures/`): 9 fixtures × 5 repetitions, 45 complete runs, 270
  AI calls, all successful.
- E2 (`experiments/2026-10-09-pages/`): 6 public pages × 5 repetitions, 30 complete runs, 186
  AI calls, 185 successful.
- The runner now also stops after a failed audit (PR #9).
- Labeling helpers (`label-groups`, `label-sample`, `apply-labels`) and a Wilson interval for
  precision from a sample; E1 labeled by group on the three heuristic fixtures (53 groups for
  124 problems), E2 by a random sample of 36 problems.

**Problems and how they were solved**

- **Claude Code stopped the experiment's shell twice for low memory** (Firefox, Docker,
  `next dev` and VS Code left about 3 GB free). The runner process was not stopped with it
  and kept going, but in E1 every Chromium it started afterwards died at once with
  `0xC0000142` (`STATUS_DLL_INIT_FAILED`), which on Windows is typical for a process whose
  parent console is gone. Six audits failed in a row at the browser launch and each used up
  an attempt. They are kept as incomplete attempts; the next `run` repeated those slots. The
  runner now stops after any failed audit, so such a cascade costs one attempt. In E2 the
  same happened during the last audit, whose browser was already running, so it finished.
- **Gemini overloaded:** one E2 call failed after the SDK's three attempts with "This model
  is currently experiencing high demand". The runner stopped as designed; after a 20 minute
  pause the slot ran again without problems. A temporary error like this still counts as an
  attempt; a second failure would have given the slot up.
- **Labeling everything was not feasible.** 474 AI problems were too many for one person;
  after the first pages the author stopped, and every label so far had been `valid`. Marking
  the rest without looking would have made precision meaningless, so the scope was reduced
  instead (decisions.md, "Labeling scope"). The first sheet also showed that the instructions
  were too abstract: concrete per-row steps and the list of planted issues per page helped
  more than definitions.
- **Clusters were not filled in** (they were optional), so manual stability first equaled
  the automatic one. The labels already said which groups describe the same planted issue,
  so such groups now form one cluster unless a name is given.
- **Spreadsheet input is free text:** four verdict cells held an explanation after the
  verdict, and three groups matched an issue planted on another fixture. Both were corrected
  mechanically (explanation moved to `note`, wrong match removed) and recorded in the E1
  README.

**Results** (details in the two experiment READMEs and `metrics.md`)

- Rules on the fixtures: precision and recall 1.0 in every repetition; identical results
  every time. On public pages mean Jaccard 0.98; the Lighthouse performance score varied by
  up to 31 points between repetitions of the same page.
- AI on the three heuristic fixtures: lenient precision 0.95 (Wilson 95 % from 0.90 to 0.98),
  strict 0.80, recall 0.96 (48 of 50 planted issues; only the date format was missed twice).
  All six invalid findings misread the dialog on `promo-modal` as a layout fault.
- AI on the public pages (sample of 36): 35 valid, 1 unsure, precision 1.00 (from 0.90 to
  1.00).
- AI stability: the model saw byte-identical input on every fixture and on Wikipedia, yet
  mean Jaccard was 0.44 (fixtures, automatic key), 0.69 with manual clusters on the three
  labeled fixtures, and 0.10 on Wikipedia. The model is mostly right about what it reports,
  but what it reports varies from run to run.

**Limitations for the thesis:** the labels come from one person, the author of the system;
precision on the public pages rests on 36 problems; AI findings on the six rule fixtures
were not labeled.

## 2026-10-25 — Milestone 7: deploy

**Goal:** the app at a public address on a friend's Hetzner server, through Coolify, safe to
run next to other applications and light on resources.

**Built**

- SSRF protection in three layers with one rule (ports 80/443, public addresses only;
  `packages/shared/src/net`): the web app refuses internal addresses when an audit starts, the
  worker checks again before the capture, and every request of the browser, Lighthouse's
  included, goes through an egress proxy in the worker that connects only to the address it
  checked. New error code `blocked-address` and capture note `blocked-requests`.
  `ALLOW_PRIVATE_URLS=true` keeps local development and the experiment as before.
- Sign-up with an invite code (`SIGNUP_INVITE_CODE`, a Better Auth hook).
- Docker images: web (Next.js standalone, 421 MB) and worker (Node 24 slim with only the
  Chromium headless shell, 1.51 GB), a one-off migration service, `docker-compose.prod.yml` for
  Coolify with limits, health checks, log rotation and a 5-minute stop grace period, and an
  override for a local trial.
- `docs/deploy.md`: setup in Coolify, variables, logs, restart, backup and restore.
- Tests: the address rule (38 cases), the proxy (HTTP, CONNECT, refusals, connecting to the
  checked address) and a capture through the proxy with a real Chromium and Lighthouse, whose
  page asks for internal addresses through an image, an iframe, fetch, a WebSocket, a service
  worker and a redirect (290 tests in total).

**Problems and how they were solved**

- **Coolify cannot separate web and worker by network.** Its documentation does not cover
  custom networks; its source (v4.5.0) shows that every network in the file and its own network
  are added to every service, and that every container gets every variable. Separate networks
  would need its "Raw" mode. The limitation is recorded; the browser is kept off every internal
  address by the proxy instead (decisions.md).
- **`next build` failed without runtime variables,** which a Docker image does not have at
  build time: `env.ts` threw while Next.js collected page data. Placeholders during the build,
  a queue created on first use, and validation at server start (`instrumentation.ts`).
- **Lighthouse stopped loading after an unrelated `pnpm add`.** Lighthouse's trace engine depends
  on `legacy-javascript` and `third-party-web` as "latest", so adding `ipaddr.js` re-resolved
  them, and `legacy-javascript` 0.0.4, released two days earlier, does not load. Found because
  the new Lighthouse-through-the-proxy test failed with "exited with code 1"; the full error
  only showed when the child process was run by hand. Both are pinned with pnpm `overrides` to
  the versions the experiments ran with.
- **The service worker check failed because of the test itself.** The service worker in the
  test page never sent its request: its script was a constant built when the module loaded, before
  the internal server's port was known (`127.0.0.5:undefined`). A debugging script with the same
  launch options showed that service worker requests do go through the proxy; the script is now
  built per request.
- **A stopped worker failed its audit at once.** The local trial stopped the worker in the
  middle of an audit: the container stopped after 0.7 s with "Target page, context or browser
  has been closed". Playwright closes the browser on SIGTERM by default, before the worker's own
  handler could let the audit finish. With `handleSIGTERM: false` the same test waited 19 s,
  the audit ended as done, and only then did the container stop.
- **The official Playwright image was 2.6 times larger** (3.89 GB against 1.51 GB) because of
  Firefox, WebKit and ffmpeg, so the worker uses a slim Node image with the headless shell only.
- **Docker Compose rejects Coolify's `exclude_from_hc`,** so the local trial runs a copy of the
  compose file without that line (Coolify removes it itself).
- **Two false alarms while testing:** Better Auth refused the trial's sign-up with
  `INVALID_ORIGIN` because the request said `127.0.0.1` while `BETTER_AUTH_URL` said
  `localhost`; and a Cyrillic address sent with `curl` from Git Bash arrived as `????_???`, so
  Wikipedia showed its main page. Neither was a bug in the app.

**Measured in the local trial** (production compose, demo model): the long Novi Sad article on
sr.wikipedia.org took 83 s; the worker peaked at 1.2 GB and 1.5 cores, the whole stack idles at
about 360 MB. Web image build 2 min 20 s, worker image 2 min 50 s. Real redirects from
httpbin.org to 169.254.169.254, `https://127.0.0.1` and `http://web:3000` all ended as
`blocked-address`.

**First deploy** (2026-10-27, https://squint.kivos.dev, from the `feat/deploy` branch)

- The Coolify team's GitHub App belongs to another account and could not see the private
  repository; the author registered an app of their own, installed for this repository only.
- **The first build failed in one second:** "required variable SIGNUP_INVITE_CODE is missing a
  value". On my advice the two secrets had been unmarked as "Buildtime", but Coolify's build
  step runs `docker compose build` with only the buildtime variables, and Compose checks
  `${VAR:?}` even when it only builds. The same log showed that Coolify had added `ARG` lines to
  our Dockerfiles ("Added 10 ARG declarations … for service web") and was passing every
  buildtime variable, passwords included, into the image build. Its source (v4.5.0) showed the
  setting behind it, "Build arguments" on the Advanced page; with it set to manual and the
  secrets back on Buildtime, the second deploy built in about 2 minutes and started cleanly.
- Coolify added a `www.` variant of the domain by itself; it was removed (no DNS record, and its
  certificate requests would only fail).
- Checks on the server: HTTPS, sign-up with and without the invite code, SSRF (direct internal
  addresses refused by the web app, a redirect to 169.254.169.254 stopped by the egress proxy),
  the worker container cannot resolve Coolify's own containers, and the sign-in rate limit
  cannot be avoided with a made-up `X-Forwarded-For`.
- **First real audit** (www.fimek.edu.rs, Gemini from the production project): 2:29, 6 of 6 AI
  calls, 138 problems (7 high, 102 medium, 29 low), nearly the same split as the local audit of
  the same page on 2026-10-06 (7 / 101 / 30). The author's account has no terminal on the server,
  so the worker's own cgroup counters were read before and after: peak 924 MiB, on average 0.46
  cores.

## 2026-10-30 — UI polish, Serbian axe texts and a fuller capture

- **UI round (PR #15):** settings with tabs, a page field in the audit list pagination, a 404
  page, pointer cursors, copy without first person ("Snimanje stranice"). The account menu stayed
  open after "Podešavanja naloga": Base UI's link items default to `closeOnClick: false`,
  expecting a full page load, while a Next.js `<Link>` keeps the header and its open menu. The
  report no longer shows how it was made (`decisions.md`).
- **Report text in two languages:** 13 axe rules had Serbian text, every other rule reached the
  report in axe's English (axe has no Serbian locale). All 69 rules we run now have Serbian text,
  and a test lists axe's rules for our tags and fails on any rule without one.
- **Empty areas in screenshots:** an audit of www.strelagroup.com showed half-empty sections.
  Captures of the same page with different settings found two separate causes: 54 elements
  still at `opacity: 0` (reveal-on-scroll that needs a pause, which 150 ms steps never gave) and
  a whole section missing because Chromium does not draw `background-attachment: fixed` in
  full-page screenshots. Slower half-viewport steps fixed the first, switching fixed backgrounds
  to `scroll` the second (`decisions.md`). Each became a capture test that failed first.
- **A copyright year "in the future":** Gemini reported "© 2026" as a future date, since it takes
  its training cutoff for today. The request now carries the date of the audit (prompt `v2`).
