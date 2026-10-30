# Decisions

One short entry per significant decision: date, problem, options, choice, reason.
Newest entries at the bottom.

## 2026-09-30 — AI generation config instead of "temperature 0"

- **Problem:** The original plan fixed temperature at 0 for reproducibility. Current
  Claude Sonnet models (Sonnet 5, Sonnet 5.5) return a 400 error for a non-default
  `temperature`, and they think adaptively by default, so the `effort` level also
  shapes the result.
- **Options:** (a) use an older model that still accepts `temperature` (e.g. Sonnet 4.6);
  (b) use the current model and record the full generation config for every call.
- **Choice:** (b). Default model `claude-sonnet-5-5`. The exact configuration (model,
  effort, temperature only when the model supports it) is chosen in the evaluate
  milestone and written to `ai_runs` for every call (`effort` and `temperature` are
  nullable columns).
- **Reason:** Reproducibility comes from recording what produced a result, not from one
  parameter. Stability of findings is measured empirically in the experiment anyway,
  which is itself a thesis result.

## 2026-09-30 — Local disk storage instead of MinIO / S3

- **Problem:** The plan used MinIO as local S3. MinIO stopped publishing community
  images in 2025, its images were removed from Docker Hub on 2026-09-11, quay.io stopped
  allowing anonymous pulls on 2026-09-24, and the last free release has an unpatched
  CVE (CVE-2026-40344).
- **Options:** another S3-compatible server (RustFS, SeaweedFS, Garage), or local disk.
- **Choice:** Local disk in dev and in production, behind a `StorageProvider` interface
  (`put`, `get`, `delete`, `getReadUrl`) with one implementation, `LocalStorage`,
  selected by `STORAGE_DRIVER=local`. Files are served by the web app through an API
  route that checks audit ownership.
- **Reason:** One less service to run and explain. The interface keeps the door open
  for an object store later. Consequence: web and worker must share the storage
  directory (same host or a shared volume), which is noted for the deploy milestone.

## 2026-09-30 — Pinned Docker images

- **Choice:** Every image in `docker-compose.yml` is pinned to an exact version
  (`postgres:18.6-alpine`, `redis:8.10.2-alpine`), never `latest`.
- **Reason:** A fresh clone must start the same infrastructure that was used for the
  experiment results. The MinIO removal showed that floating tags can disappear or
  change under you.

## 2026-09-30 — Tooling versions: TypeScript 6, ESLint 10 without eslint-config-next

- **Problem:** The newest TypeScript (7.0) is not supported by `typescript-eslint`
  (peer range `<6.1.0`). ESLint 9 reached end of life on 2026-08-06, but
  `eslint-config-next` pulls in `eslint-plugin-react`, `eslint-plugin-import` and
  `eslint-plugin-jsx-a11y`, which only support ESLint 9.
- **Choice:** TypeScript 6.0.x. ESLint 10 with `typescript-eslint` (type-aware rules),
  plus `@next/eslint-plugin-next` and `eslint-plugin-react-hooks` used directly instead
  of `eslint-config-next`.
- **Reason:** Stay on supported versions. The Next.js rules and the Rules of Hooks are
  kept; the style rules of `eslint-plugin-react` are mostly covered by TypeScript.
  Revisit when `eslint-config-next` supports ESLint 10.

## 2026-09-30 — Separate worker process for the analysis

- **Problem:** An audit will run a browser, Lighthouse and several AI calls, which takes
  from tens of seconds to minutes and a lot of memory.
- **Options:** (a) run the pipeline inside Next.js route handlers or server actions;
  (b) a separate Node process that consumes jobs from a queue.
- **Choice:** (b). `apps/web` only creates the audit row and enqueues a job; `apps/worker`
  is the only process that runs the pipeline (and later the only one that launches a
  browser).
- **Reason:** HTTP requests stay short, a slow or crashing audit cannot take the web app
  down, and the pipeline can be run and tested without the web app. The worker processes
  one audit at a time (`concurrency: 1`) because a real browser is heavy.

## 2026-09-30 — Better Auth for authentication

- **Problem:** Users must register and log in; only email + password is in scope.
- **Options:** Auth.js (NextAuth), Lucia (deprecated as a library), a hand-written
  session system, Better Auth.
- **Choice:** Better Auth with the Drizzle adapter and email + password only.
- **Reason:** It stores users and sessions in our own Postgres through Drizzle, has
  first-class email + password support (Auth.js discourages credentials login), and its
  CLI generates the Drizzle schema, so the auth tables go through the same migrations as
  everything else. Writing password hashing and sessions by hand is a security risk with
  no thesis value.

## 2026-09-30 — BullMQ on Redis as the job queue

- **Problem:** Web and worker need a reliable hand-off of audit jobs.
- **Options:** polling the `audits` table from the worker, a Postgres-based queue
  (pg-boss), BullMQ on Redis.
- **Choice:** BullMQ.
- **Reason:** Mature, typed, widely documented, handles stalled jobs and worker restarts,
  and the job payload is only `{ auditId }`, so Postgres stays the single source of truth.
  Settings: `attempts: 1` (no automatic retries; later stages call a paid API, and a
  failed audit should show its error, not silently run again), job ID = audit ID (an
  audit cannot be queued twice), and `enableOfflineQueue: false` on the web side so a
  Redis outage returns an error immediately instead of hanging the request.

## 2026-09-30 — Stage list instead of a percentage progress bar

- **Problem:** Users wait while an audit runs and need feedback.
- **Options:** a percentage bar with an estimated time remaining, or a list of stages.
- **Choice:** The full list of stages from the start (done ✓, current spinner, future
  muted), a substep counter when the count is known (e.g. 3/6 AI calls), and elapsed
  time. No percentage and no time estimate.
- **Reason:** A percentage or an ETA would be computed from guessed stage weights, i.e.
  it would show information that is not true. Every element that is shown comes from
  data the worker actually stored. Stage start and end times are recorded in
  `audit_stages`, so a measured estimate can be added later if the data justifies it.

## 2026-09-30 — Workspace packages without a build step

- **Choice:** `packages/db`, `packages/shared` and `packages/storage` export their
  TypeScript source directly (`"exports": { ".": "./src/index.ts" }`). Next.js compiles
  them via `transpilePackages`, and the worker runs through `tsx`.
- **Reason:** No build order, no watch processes and no stale `dist` folders. It can be
  revisited in the deploy milestone if a compiled worker image is needed.

## 2026-09-30 — One `.env` file in the repository root

- **Choice:** Web, worker and drizzle-kit all read the root `.env`. Next.js only looks in
  `apps/web`, so `next.config.ts` loads the root file with `process.loadEnvFile`; the
  worker uses `tsx --env-file-if-exists`. Real environment variables win over the file,
  which is what production needs. Each process validates its variables with Zod at start.
- **Reason:** One place to configure the whole system; no copies that drift apart.

## 2026-09-30 — URL validation allows localhost

- **Choice:** Only `http` and `https` URLs are accepted, but private hosts such as
  `localhost` are allowed, because fixture pages are served locally. A missing scheme
  defaults to `https`, and the URL is normalized before it is stored.
- **Known risk:** In a public deployment this lets a user make the worker load internal
  addresses (SSRF). To be handled in the deploy milestone (e.g. block private IP ranges
  unless an env flag allows them).

## 2026-10-03 — How pages are captured

- **Problem:** Every later stage (rules, AI evaluation, report) depends on what the
  capture stores, and the experiment needs repeatable captures.
- **Choices:**
  - **Viewports** 1440×900, 768×1024 and 390×844 CSS px, with `deviceScaleFactor: 1`
    (one screenshot pixel = one CSS pixel, so element boxes line up with the images). Only
    390 px emulates a phone (`isMobile`, touch), because the touch-target rule is defined
    on that viewport.
  - **A fresh browser context per viewport** in one Chromium per audit, with a fixed
    locale (`sr-RS`), time zone (`Europe/Belgrade`) and `reducedMotion: reduce`, and
    screenshots with animations disabled. Fewer moving parts between runs.
  - **Waiting:** `load` event with a 30 s timeout, then up to 5 s for network idle (best
    effort, recorded as a warning if not reached), then scrolling through the page so
    lazy content loads, then back to the top.
  - **Segments:** the full-page screenshot is also cut into viewport-height segments for
    the AI model, at most 8 per viewport. Longer pages are captured only down to that
    height and get a `page-height-truncated` warning. This bounds storage and AI cost;
    on Claude Sonnet 5.5 a 1440×900 segment is about 1,716 image tokens and is not
    downscaled (limit 2576 px / 4784 tokens).
  - **DOM summary:** visible elements that have their own text, are interactive or are
    media, at most 1500, with selector, role, short text, box, font size, line height,
    text color and the background behind the element. Colors are normalized to hex by
    painting them on a canvas, so modern formats such as `oklch()` work. Background
    images are ignored.
  - **HTTP 400 and above fails the audit** with a clear message instead of auditing an
    error page. The browser's default user agent is kept; sites that block headless
    browsers fail visibly rather than being worked around.
  - **Settings are constants in code** (`apps/worker/src/capture/config.ts`), not env
    variables, because they change results; a run is reproducible from the commit.
- **Reason:** Predictable inputs for rules and the AI model, bounded cost, and nothing
  hidden: every limitation shows up as a stored warning.

## 2026-10-03 — Browser-side code is plain JavaScript

- **Problem:** Functions passed to Playwright's `page.evaluate()` failed with
  `ReferenceError: __name is not defined`. The worker runs through tsx (esbuild), which
  rewrites named functions to call a `__name()` helper; that helper exists in Node, not
  in the audited page.
- **Options:** inject a fake `__name` into every page; run the worker without tsx;
  keep the browser code in a plain `.js` file and send it as text.
- **Choice:** `page-scripts.browser.js`, plain JavaScript with `// @ts-check` and JSDoc
  types (so TypeScript still checks it), evaluated as a string. The result is validated
  with Zod on the Node side.
- **Reason:** No hacks inside the audited page, and the code that runs in the browser is
  exactly the code in the repository.

## 2026-10-03 — axe-core runs during capture; rules are pure functions over stored data

- **Problem:** axe-core needs the live page, while the custom rules only need the DOM
  summary. Loading the page again in the checking stage would cost time and could show a
  different page (rotating content, A/B tests) than the screenshots.
- **Options:** (a) reload the page in the checking stage; (b) keep the pages open and
  hand them from capture to checking in memory; (c) run axe in the capture stage on the
  already loaded page, store a compact axe report next to the screenshots, and let the
  checking stage turn stored data into findings.
- **Choice:** (c). `capture/<width>/axe-report.json` holds the violations (WCAG 2.1 A/AA
  tags only, with the axe-core version and each element's position). The checking stage
  reads DOM summaries and axe reports and runs `runRules()`, which is a pure function.
- **Reason:** One page load per viewport, so screenshot, DOM summary and axe results
  describe the same page. The rules need no browser, are unit-tested on hand-made data,
  and can be re-run on old captures (useful for the experiment, e.g. after changing a
  threshold). Cost: axe time (about 1 s per viewport) is counted in the capture stage.

## 2026-10-03 — Custom rules: what they check and where

- **Touch targets** (390 px viewport only): interactive elements smaller than 44×44 px
  (WCAG 2.5.5, AAA). Below 24 px (WCAG 2.5.8, AA) the severity is raised from 2 to 3.
  Links and controls inside running text are skipped, as both criteria exempt inline
  targets. The 2.5.8 spacing exception is not checked.
- **Headings** (widest viewport): more than one h1 (reported once, on the second h1),
  and a heading more than one level deeper than the previous heading. The first heading
  and going back up (h4 → h2) are not judged.
- **Type scale** (widest viewport): more than 6 distinct font sizes among elements with
  text, sizes rounded to 0.5 px.
- **Spacing scale** (widest viewport): more than 8 distinct spacing values (vertical
  margins, paddings, flex/grid gaps), rounded to whole pixels, ignoring values under 4 px.
  Horizontal margins are excluded because `margin: auto` produces arbitrary values.
- **axe-core** (every viewport): one finding per violating element, category = axe rule
  ID, severity from the impact (minor 1 … critical 4).
- **Reason:** The structure and style rules describe the page, not a viewport, so they
  run once instead of producing three copies. The thresholds 6 and 8 are heuristics, not
  standards; they are constants in `apps/worker/src/rules/config.ts` and are to be
  checked against the experiment data.

## 2026-10-03 — Report text of rule findings

- **Choice:** Serbian titles, descriptions and recommendations for the custom rules and
  for the most common axe rules, all in `apps/worker/src/rules/texts.ts`. Other axe rules
  fall back to axe's English help text plus a link to its documentation.
- **Reason:** Report text must be Serbian and live in one module (CLAUDE.md). Translating
  all ~50 WCAG axe rules up front has little value; the fallback is visible and honest,
  and new translations can be added when a rule shows up in practice.

## 2026-10-03 — User-facing error messages from error codes

- **Problem:** A failed audit showed raw browser errors such as
  `page.goto: net::ERR_NAME_NOT_RESOLVED`, which mean nothing to a user.
- **Choice:** The worker throws an `AuditError` with a code (`site-not-found`,
  `connection-failed`, `certificate-error`, `page-load-timeout`, `http-error`,
  `queue-unavailable`, `interrupted`, `internal`) and stores it in `audits.error_code`
  next to the technical message. Chromium's `net::ERR_*` errors are mapped to codes in
  one place (`apps/worker/src/pipeline/audit-error.ts`). The web app shows a Serbian
  message per code; the technical message stays in the database and is folded away under
  "Tehnički detalji".
- **Reason:** Users get an explanation they can act on, while the exact cause stays
  traceable. Unknown errors become `internal` instead of guessing.

## 2026-10-03 — Page scripts and axe-core run in an isolated world

- **Problem:** https://fimek.edu.rs/ failed with invalid DOM-summary data. The page loads
  MooTools, which replaces `Array.from` with a version that does not understand `Map`.
  Code passed to `page.evaluate()` runs with the page's built-ins, so our script broke.
  axe-core, injected the same way by `@axe-core/playwright`, did not fail but silently
  missed violations on that page.
- **Options:** avoid the affected built-ins one by one (never complete); restore them from
  a fresh iframe (changes the page's DOM); run our code in an isolated world.
- **Choice:** Every script the capture runs in the page, including axe-core itself, is
  evaluated through CDP in an isolated world (`Page.createIsolatedWorld` +
  `Runtime.evaluate`): same DOM, its own untouched JavaScript built-ins, as browser
  extensions do. `axe-core` is used directly (`axe.source` + `axe.run`) instead of
  `@axe-core/playwright`. Content inside iframes is no longer checked by axe; it is
  usually third-party (maps, videos, ads).
- **Reason:** The audited page cannot change our measurements. On fimek.edu.rs the
  isolated axe run found 10 contrast and 6 link-in-text-block violations that the
  page-world run had silently missed.

## 2026-10-03 — Lighthouse: where, how and what becomes a finding

- **Where:** at the end of the capture stage (step 4 of 4), in the same Chromium, which
  is launched with a remote debugging port for it. Like axe, Lighthouse only collects
  data there; a compact report (scores and the weighted audits that lowered them) is
  stored, and the checking stage turns it into findings with a pure function. The full
  Lighthouse result (several MB) is not kept.
- **Settings:** Lighthouse's defaults, i.e. mobile emulation (412 px) with simulated
  throttling, as on PageSpeed Insights, so scores can be compared with that well-known
  tool. Categories: performance, accessibility, best practices, SEO. Audit titles in
  Serbian (`locale: "sr-Latn"`, built into Lighthouse).
- **Findings:** one page-level finding per category below 90; below 50 the severity is
  raised from 2 to 3. These are Lighthouse's own bands (90–100 good, 50–89 needs
  improvement, 0–49 poor). The finding names the three weakest weighted audits.
- **Failure is not fatal:** if Lighthouse fails (e.g. the site blocks it), the run is
  stored with its error and the audit continues with the other checks. A missing
  Lighthouse result should not throw away screenshots and axe results.
- **Not in the fixture ground-truth test:** category scores are not planted issues, and
  Lighthouse adds 10–20 s per page. It has its own integration test.
- **Known limitation:** scores, especially performance, vary between runs; Lighthouse's
  documentation itself recommends treating them as a distribution. The audit page says
  so, and the experiment can measure it.

## 2026-10-03 — Lighthouse runs in its own Node process

- **Problem:** With Lighthouse loaded inside the worker, `pnpm dev` hung on Windows: the
  worker process stayed alive but idle, without opening any connection, either at startup
  (static import) or at the Lighthouse step (dynamic import). The same code ran fine with
  `tsx` directly, with `pnpm exec`, and with `pnpm --filter … dev`; only parallel
  scripts with `tsx watch` hung. The exact cause inside Lighthouse's module graph was not
  found.
- **Choice:** The worker starts `lighthouse-child.mjs` with plain `node` (no tsx), with
  stdin closed, and reads the Lighthouse result from its stdout. The run is killed after
  90 s (`LIGHTHOUSE_TIMEOUT_MS`) and then counts as a failed Lighthouse run.
- **Reason:** Besides avoiding the hang, a separate process is the safer design anyway: a
  hanging or crashing Lighthouse cannot take the worker down, and its memory is freed
  after every run.

## 2026-10-03 — Capture waits for the document, not for every ad

- **Problem:** https://www.blic.rs failed with "Timeout 30000ms exceeded" at 768 px. The
  capture waited for the `load` event, which on ad-heavy pages comes late or not at all:
  measured on blic.rs, DOMContentLoaded after about 1 s, `load` after 2–24 s with more than
  2,000 requests on the phone viewport.
- **Choice:** `page.goto` waits for DOMContentLoaded (30 s; if even the document does not
  arrive, the audit fails as before), then up to 15 s for `load`. If `load` does not
  come, the page is captured as shown, `loadMs` is stored as null and the capture gets a
  `page-load-incomplete` warning. Lighthouse gets `maxWaitForLoad: 30 s` (its default is
  45 s) and a 120 s overall limit; its own warnings (e.g. "the page loaded too slowly") are
  stored and shown next to the scores.
- **Reason:** A UX audit is about what a visitor sees, which is there long before the last
  ad request finishes. Failing the whole audit for that was wrong; recording it as a
  warning is honest.

## 2026-10-04 — What the AI model gets

- **Problem:** Why not send the URL and ask the model to judge the UX? Because the model
  would then see whatever its own tools fetch (often no rendering, no phone layout), and
  the result could not be traced to an exact input.
- **Choice:** For each of two viewports, 1440 px (desktop) and 390 px (phone), the model
  gets every captured viewport-height segment (at most 8, the same limit as the
  screenshots), a compact list of up to 400 visible elements (selector, tag, role, short
  text, position and size, font size, colors) and the heuristics to evaluate. The 768 px
  tablet layout is left to the rules: it rarely shows problems that neither desktop nor
  phone show, and it would add a third of the cost.
- **Not sent: rule findings.** The AI evaluation is independent of the rules, so the
  experiment can compare the two sources and the merge stage can measure where they
  agree. The prompt tells the model not to report what rules measure (contrast, labels,
  touch targets, headings, speed).
- **Known limitation:** pages longer than 8 viewport heights are evaluated only down to
  that height, as in the screenshots. The audit page already warns about it
  (`page-height-truncated`), and the request tells the model the full page height.
  A higher limit raises the cost linearly; how often it matters can be counted in the
  experiment (pages with `page-height-truncated`) and the limit revisited then.

## 2026-10-04 — Heuristic groups, effort and call order

- **Groups:** the 10 Nielsen heuristics are split into three calls per viewport:
  clarity and design (H1, H2, H6, H8), control and consistency (H3, H4, H7), errors and
  help (H5, H9, H10). One prompt with all ten gives the model too much to attend to at
  once; ten prompts would cost ten times the images. The groups put heuristics that look
  at the same things together. They are part of the rubric, so changing them is a new
  prompt version. 2 viewports × 3 groups = 6 calls, shown as the substep counter.
- **Effort:** `medium` by default, configurable through `AI_EFFORT`. Sonnet 5.5's default
  is `high`; `medium` is the documented balance for most tasks, and the experiment can
  compare levels. Temperature is not sent: Sonnet 5.5 rejects a non-default one. Both
  are stored with every call.
- **Order and caching:** the three calls for one viewport run one after another, and the
  request puts what they share (system prompt, screenshots, element list) before one
  cache breakpoint, with only the heuristics after it. The second and third call read the
  screenshots from the prompt cache at a tenth of the input price. Parallel calls would
  all pay the full price and finish only slightly sooner.

## 2026-10-04 — Structured output and checking each finding

- **Structured output:** `generateText` with `Output.object` and a Zod schema. For
  Sonnet 5.5 the AI SDK sends it as `output_config.format` (JSON schema output). The
  older approach, a forced tool call, is rejected by Sonnet 5.5 (`tool_choice` `any` or
  `tool` returns 400).
- **Loose schema, strict checks after parsing:** the schema only fixes the shape (plain
  integer severity, plain strings), because one bad value would otherwise fail the whole
  call and lose its other findings. Each finding is then checked on its own: severity
  outside 1–4, a heuristic outside the call's group, or an empty text drops it, and the
  number dropped is stored in `ai_runs.dropped_findings`. The JSON schema supported by the
  API cannot express `minimum`/`maximum` anyway; the AI SDK strips them.
- **Selectors:** the model must copy a selector from the element list it was shown. A
  selector that is not in that list is not trusted: the finding is kept as page-level,
  and the unknown selector stays in `evidence`, so invented selectors can be counted.

## 2026-10-04 — Prompt versions are frozen by a test

- **Problem:** "Never edit a prompt version that was used for results" is easy to break by
  accident, also by a formatter.
- **Choice:** `prompts/manifest.json` stores a SHA-256 hash of every prompt file; a unit
  test fails when a file and its hash differ. The prompts folder is excluded from Prettier.
  The prompt and rubric version are stored with every AI call.
- **Reason:** a failing test is a stronger guard than a rule in a README, and it costs
  nothing.

## 2026-10-04 — Demo model, and failed AI calls do not fail the audit

- **Demo model:** `AI_PROVIDER=mock` (the default) uses the AI SDK's `MockLanguageModelV4`,
  which returns one finding per call, clearly marked as a demo, for the first button or
  link on the page. It lets the whole pipeline and UI run without an API key or cost.
  `ai_runs.provider` records it, the audit page shows a demo notice, and the experiment
  must ignore mock runs. The real provider is the same code with a different
  `LanguageModel`, so nothing is tested only on the mock path except the model itself.
- **Failures:** a failed call (network, API error, invalid JSON, timeout after 300 s) is
  stored in `ai_runs` with its error and whatever response arrived, and the stage goes on
  with the next call. The audit ends as `done` with the rule findings; the page says how
  many AI calls failed. Rule findings are valid on their own, and losing them because the
  AI API was down would be worse than a report with a clear notice.

## 2026-10-04 — AI evaluation with Gemini instead of Claude

- **Problem:** Claude has no free use; the API needs prepaid credits. The evaluation and
  the experiment should run without cost if possible.
- **Options:** (a) buy Claude credits (estimated $0.20–0.50 per audit); (b) Gemini API
  free tier; (c) a local open model (Ollama): free and deterministic, but much weaker at
  judging UIs and writing Serbian, and it needs a strong GPU.
- **Choice:** (b), through the AI SDK's Google provider. The Anthropic provider was removed
  (still in git history, commit `ae1fbe5`); the evaluation code did not change, only the
  model factory and the provider options. Prompt v1 is unchanged: it does not mention a
  model and had not been used for real results.
- **Model:** `gemini-3.5-flash-lite`. Free-tier limits on 2026-10-04 (AI Studio): Flash
  models 5 requests/min, 250K tokens/min, **20 requests/day**, which is 3 audits a day;
  Flash-Lite models 15/min, 250K/min, **500/day**, about 80 audits. The experiment needs
  dozens of audits, so Flash-Lite is the default; `gemini-3.8-flash` is one env change
  away for a smaller comparison. Gemma 4 allows only 16K tokens/min, less than one request.
- **Settings:** `AI_EFFORT` is sent as Gemini's `thinkingLevel` (default `medium`).
  Temperature is not sent: Google recommends the default (1.0) for Gemini 3 and warns that
  lower values can cause looping. Image resolution is set explicitly to `HIGH` (1,120
  tokens per image, the current default) so a change of Google's default cannot change
  results. The provider options are stored in `ai_runs.request`.
- **Caching:** Gemini caches a shared request prefix on its own; the request order chosen
  for Claude (shared part first, heuristics last) already fits, and the explicit cache
  breakpoint was removed. It applies only from 4,096 tokens, so short pages are not cached.
- **Rate limits:** calls start at least `AI_MIN_CALL_INTERVAL_MS` (default 15 s) apart,
  at most 4 a minute. Measured on fimek.edu.rs, a desktop request has about 47K input
  tokens (6 segments, 400 elements with long selectors), so 5 calls a minute (12 s, the
  first choice) would be 235K tokens, just under the 250K limit; 4 leave room even if
  cached tokens count toward it. An audit spends one to three minutes in the AI stage.
  When the daily limit is used up, the calls fail, are stored with the error, and the
  audit ends with the rule findings.
- **Trade-off:** on the free tier Google may use what is sent to improve its products.
  The tool audits public pages, so this is acceptable; private pages should not be audited
  with it. Free-tier limits can change; the limits above are recorded with their date.

## 2026-10-06 — Merging duplicate findings

- **Problem:** the same problem is reported once per viewport (axe at 1440, 768 and 390 px,
  the AI at 1440 and 390 px), so a report would list it two or three times. Wikipedia gave
  252 findings, many of them the same element at another width.
- **Choice:** findings with the same source, category and selector are one problem. The
  most severe one is the primary finding (at equal severity the one at the widest
  viewport, then the first stored); the others get `duplicate_of_id` pointing to it.
  Nothing is deleted, so every raw AI finding keeps its `ai_run_id` (CLAUDE.md).
  - Findings without a selector (page-level) are never merged: two page-level AI findings
    under the same heuristic can be about different things.
  - Rule and AI findings are not merged with each other, even about the same element, so
    the experiment can compare the two sources.
  - Two AI findings about the same element under the same heuristic at the _same_ viewport
    are merged as well; the key from CLAUDE.md is category + selector. Rare in practice.
- **Reason:** the simplest key that is exact. Selectors (ours and axe's) are built from the
  DOM, not from the layout, so the same element has the same selector at every width.
  Duplicates stay in the database, so the experiment can count raw findings or merged
  problems.

## 2026-10-06 — Priority from severity and frequency

- **Problem:** severity alone does not say what to fix first; a problem on every layout
  matters more than one that shows on one.
- **Choice:** score = severity (1–4) + 1 if the problem is _frequent_: its check ran at
  more than one viewport and found it at all of them. High priority from 4, medium at 3,
  low up to 2. Stored on primary findings only (`findings.priority`, 1 = high … 3 = low, as
  P1–P3 in bug trackers; a CHECK keeps it off duplicates). Where a check ran: axe at every
  viewport with an axe report, the AI at the viewports where the call for the same
  heuristic group succeeded, every other rule at one viewport (`ruleCheckedViewports`).
- **Changed during implementation:** the first version gave the +1 when the problem showed
  at _all_ viewports its check ran at, which is always true for checks that run at one
  viewport only (touch targets, headings, type and spacing scale, Lighthouse). Measured on
  stored audits, that made 192 of 224 problems on Wikipedia high priority (176 of them touch
  targets) and 80 of 138 on fimek.edu.rs (72 touch targets), so "high" meant almost
  everything. With the +1 only where frequency can be measured: Wikipedia 16 high / 179
  medium / 29 low, fimek 7 / 101 / 30.
- **Reason:** both inputs are measured facts, the rule fits in one sentence, and the
  thresholds are constants that the experiment data can revisit. A phone-only problem
  (such as a small touch target) affects only phone users, so it keeps its severity.

## 2026-10-06 — Report view

- **Choice:** when the merge stage has run, the audit page shows one "Izveštaj" section
  instead of the two finding lists: a summary table (problems per priority and source) and
  one list ordered by priority. Rule problems of the same kind and priority share an entry
  with their elements folded away (their texts are generic per rule); every AI problem is
  its own entry, because the model writes its own text for each. Within a priority, entries
  with more problems come first, then the more severe ones. A problem lists the viewports of
  all its duplicates.
- **Old audits:** audits made before the merge stage have no priorities and keep the old
  view; they are not merged afterwards, so their stored data stays as it was produced.

## 2026-10-06 — The experiment runner runs audits in its own process

- **Problem:** the experiment audits the same pages many times. It must use exactly the
  pipeline the app uses, tag each audit with its experiment and repetition, and run alone:
  a second worker (e.g. the developer's `pnpm dev`) must never take an experiment audit,
  possibly with another AI provider.
- **Options:** (a) through the web API: needs a login session, a running web app and API
  changes; (b) audits in the database plus a separate BullMQ queue with a worker started
  for it; (c) a runner that creates the audit rows and calls `runAudit()` itself, the same
  function the worker calls for each job.
- **Choice:** (c), in `apps/worker/src/experiment/` (the package that already has the
  pipeline, Playwright and the database; `scripts/` has no dependencies). Audits run one
  after another; no queue is involved, so no worker can pick one up. The runner refuses to
  start while another audit is running, because two browsers at once would distort
  Lighthouse scores and stage durations. Its AI settings come from `.env.experiment`
  (git-ignored), read after `.env`, so the development setup keeps the demo model.
- **Reason:** identical analysis code (BullMQ only delivers the audit ID) with fewer moving
  parts; "only one worker" holds by construction instead of by discipline.

## 2026-10-06 — Experiments, repetitions and complete runs

- **Schema:** an `experiments` table (name = folder name, the plan, and the configuration:
  git commit, AI provider, model, effort, prompt version) and `audits.experiment_id` + `rep`,
  with a CHECK that both or neither are set. A table rather than a bare ID, so the foreign
  key holds and the configuration is stored next to the results. Every repetition is its
  own audit, so an audit ID identifies one run.
- **Complete run:** the audit is `done` and all 6 AI calls succeeded. An audit with a failed
  call has valid rule findings, but its missing heuristic group would look like AI
  instability. Only complete runs enter the metrics; the others are exported with
  `complete = false`.
- **Order and stopping:** repetition 1 of every target, then repetition 2, and so on, so a
  run that stops halfway leaves every target with the same number of runs. The runner stops
  after the first audit with a failed AI call (usually the daily quota) instead of wasting
  further audits; running it again continues where it stopped. A repetition gets at most two
  attempts, so a page that always fails cannot use up the quota. Since 2026-10-09 it also
  stops after a failed audit: in E1 the browser could no longer start after the shell around
  the runner was stopped, and six audits in a row failed and used up an attempt each.
- **Reproducibility guards:** the runner refuses uncommitted changes in files that affect
  results (everything except `experiments/`, `docs/`, the web app and top-level Markdown),
  and a continued experiment must have the same plan, AI settings and code as when it
  started (`git diff` against the stored commit). Demo-model runs are allowed only under a
  `dry-` name and are stored in `.data/experiments/`, outside git.

## 2026-10-06 — Experiment results as files

- **Choice:** `pnpm experiment export` writes the raw results once (it refuses to overwrite
  them, and to export before every run is done): runs, findings (duplicates included),
  AI calls, raw model responses, the fixtures' ground truth and the prompt version used.
  `pnpm experiment metrics` computes everything from these files only.
- **Input hash:** every AI call gets a SHA-256 of its request text and screenshots. Equal
  hashes across repetitions mean the model saw byte-identical input, so differences in its
  findings come from the model, not from the page. On fixtures the input was identical in
  every repetition of the dry run.
- **Reason:** the results can be kept in git and recomputed by anyone without the database;
  the database stays the source for tracing a row back to its stored AI call.

## 2026-10-06 — Experiment metrics

- **Unit:** a problem, i.e. a primary finding after merging, so a problem seen at three
  viewports counts once. Only complete runs count.
- **Rules on fixtures:** a problem matches a planted issue with the same category and
  element (and viewport, where `expected.json` names one), as in the fixture test.
  Precision = TP / (TP + FP), recall = TP / (TP + FN), summed over runs and fixtures
  (micro-average). Lighthouse findings are left out: category scores are not planted issues
  (an SEO score below 90 on a fixture would count as a false positive). Lighthouse scores
  are reported separately as mean ± sd per category.
- **AI:** judged by hand (labels, see the next entry). Strict precision = problems that
  describe a planted issue / (valid + invalid); lenient precision = valid / (valid +
  invalid); `unsure` is left out of both and reported. Recall = planted heuristic issues
  found / planted heuristic issues, per run. On public pages there is no ground truth, so
  only lenient precision.
- **Stability**, per target, separately for rules, Lighthouse and AI: the mean ± sd of the
  Jaccard similarity |A ∩ B| / |A ∪ B| of the problem sets of every pair of runs (5 runs =
  10 pairs; two empty sets count as identical), problems per run, how many problems
  appear in every run and in only one, and for problems in at least two runs the share with
  the same severity. Problems are compared by key: rules by category + element (exact);
  AI automatically by heuristic + element, where a page-level AI problem always gets its
  own key (a lower bound), and by the manual clusters from the labels.
- **Reason:** standard, simple definitions that can be computed by hand for a small example,
  and every input is a measured fact or an explicit label.

## 2026-10-06 — Manual labeling of AI findings

- **Problem:** whether an AI finding is right cannot be checked automatically, and on public
  pages there is no ground truth at all.
- **Choice:** `labels.csv` has one row per AI problem of a complete run, labeled in Google
  Sheets (CSV import and download; Excel with Serbian regional settings expects `;` and
  garbles UTF-8 without a BOM). Columns: `verdict` (valid, invalid, unsure), `matches`
  (planted issues, fixtures only), `cluster` (the same problem across repetitions) and
  `note`. The criteria are written down in `experiments/README.md` before labeling.
  The metrics validate the file and report every error with its row number.
- **Known limitation:** the labels are given by the author of the system. A second rater on
  a sample, with Cohen's kappa, would measure agreement; it is not planned.

## 2026-10-06 — Experiment plan and AI quota

- **Quota:** Gemini Flash-Lite allows 500 requests a day on the free tier, per project (not
  per API key), reset at midnight Pacific time (09:00 in Belgrade). An audit makes 6, so at
  most 60 audits (360 requests) are planned per day; the rest is a reserve for repeated
  runs and manual tests.
- **Plan:** E1, 9 fixtures × 5 repetitions = 45 audits (270 requests, day 1); E2, 6 public
  pages × 5 = 30 audits (180 requests, day 2); day 3 is a reserve. Comparing effort levels or
  a Flash model (20 requests a day) only if time allows.
- **Repetitions:** 5 give 10 pairs per target for the Jaccard similarity. The rules are
  deterministic and need no more; for the AI it balances the quota against labeling work.
- **Pages:** different kinds with stable content: a minimal page (example.com), a reference
  of good design (gov.uk), a long faculty site with a cookie banner (fimek.edu.rs), a
  Wikipedia article, a web shop category page and a public service with forms. News front
  pages are left out: their content changes between repetitions, which would mix page
  changes into the measured AI instability. Chosen on 2026-10-07 and captured once with the
  demo model to make sure each one loads: https://example.com/, https://www.gov.uk/,
  https://www.fimek.edu.rs/, https://sr.wikipedia.org/wiki/Нови_Сад (Novi Sad, a long
  article), https://gigatron.rs/mobilni-telefoni-tableti-i-oprema/mobilni-telefoni (the
  mobile phones category of a large Serbian electronics shop) and https://euprava.gov.rs/
  (the national e-government portal).
- **Fixtures for the AI:** the six fixtures plant only issues that rules find, and the prompt
  tells the model not to report those, so AI recall on them would be 0 by design. Three new
  fixtures plant heuristic issues (field `heuristic` in `expected.json`); the fixture test
  requires the rules to find nothing on them.

## 2026-10-07 — Layout of the redesigned web app

- **Problem:** the first UI was a plain column of shadcn defaults. The redesign needs a
  layout before any screen is drawn.
- **Options:** (a) a classic dashboard with a sidebar and summary cards; (b) a
  single-purpose tool like PageSpeed Insights or WAVE: a URL input, a progress view and a
  report.
- **Choice:** (b). A slim top bar, no sidebar. The start page is the URL input with the
  recent audits below it; the report is the main screen.
- **Reason:** the app has four screens and two destinations, so a sidebar would be almost
  empty, and dashboard summary cards would show numbers nobody acts on. The report is
  where the user spends the time; real sites produce 85–370 problems in 10–25 entries,
  which needs filtering and, later, problems marked on the screenshots (`findings.bbox` is
  stored for almost every finding).

## 2026-10-07 — Design system bounded by Squint's own rules

- **Problem:** the visual rules (type sizes, spacing, sizes, colors) need a basis that can
  be defended, and a UX audit tool whose own UI fails its checks would undermine it.
- **Choice:** the design system follows the thresholds of Squint's own rules: exactly 6
  font sizes, 8 spacing steps, 44 px targets, AA contrast for text and 3:1 for input
  borders and focus outlines, one h1 per page. Details in `design-system.md`.
- **Checked:** on the login and register pages at 1440, 1024 and 390 px: 5 font sizes, 8
  spacing values, the only targets under 44 px are links inside a sentence (exempt), one
  h1, no horizontal scroll.
- **Reason:** the thresholds are already recorded and argued (rules/config.ts and the
  entries above), and the final pages can be audited by Squint itself.

## 2026-10-07 — Palette and visual direction (Claude Design)

- **Process:** the visual direction of the login screen was explored in Claude Design
  (Anthropic's design tool). It was given a written brief (`design-brief.md`, v1) with the
  hard rules, the copy and three candidate palettes from the author: space indigo +
  lavender, evergreen + dry sage, dusty olive + taupe. Its handoff (HTML prototype and
  token table) was reviewed against the brief before implementation.
- **Choice:** evergreen `#082D0F` with dry sage `#CACC90`, a dark brand panel next to the
  form, carbon black `#252422` text, sage-tinted neutrals.
- **Trade-off:** green means "passes" in the report. Evergreen is kept nearly black and
  used only for actions and surfaces; success is a separate mid green that always has a
  label or an icon; the brand is never used to signal a pass.
- **Changed from the handoff:** an illustration gap of 13 px would have been a ninth
  spacing value (Squint would flag its own login page), so it is drawn with a width; the
  fixed 720 px panel became half the width so the form fits from 1024 px; a fixed
  `100vh` height became a minimum height; `--accent` stayed neutral (shadcn uses it for
  menu hovers) and sage got its own token; the login form no longer checks password length
  (that is a rule for new passwords; the server rejects a wrong one).

## 2026-10-07 — Audience, logo and login copy

- **Problem:** the first login panel spoke to developers ("1440, 768 i 390 px", "WCAG 2.1
  AA", "Nilsenove heuristike") and its logo was an open eye.
- **Audience:** the author plans Squint as a SaaS for people who audit the sites of their
  current and future clients (freelancers, agencies, designers), not all of them
  technical. User-facing text speaks to them in plain words; technical detail stays in the
  report, where it is evidence.
- **Choice:** headline "Pokažite klijentima šta na njihovom sajtu treba popraviti." with
  three plain points (devices, automatic checks and AI in one place, a fix for every
  problem); the problem labels on the sketch say what is wrong ("Tekst se slabo vidi")
  instead of measurements. Logo: two squinting eyes, chosen by the author from four
  options (two robot "agent" heads, two eyes, one eye) because the name comes from the
  "squint test".
- **Accepted imprecision:** the copy says "sajt", while one audit covers one page
  (multi-page crawling is out of scope); "sajt" is the word non-technical users know.

## 2026-10-08 — Start page, account menu and settings

- **Start page:** a dark brand band with the new-audit form on the left and a browser
  window on the right (its address bar repeats the typed address, three devices, the three
  steps of the analysis in plain words); below it the user's audits. The mockups were
  reviewed with the author in two rounds (design canvas); the input started inside the
  browser window and moved to the left, because inside the illustration it was not
  recognisable as the main control.
- **List:** a table from 1024 px up (site, status, problems per priority in three
  columns, start time, a `⋯` menu), cards below it, because a seven-column table does not
  fit a phone. A click on the row opens the report; `⋯` holds "run again" and "copy
  address". Pages of 10 with previous/next (the author preferred them to infinite
  scroll: a page can be linked and found again).
- **Search, filter and page live in the address** (`?q=…&status=…&page=…`) and are plain
  links and a GET form. Back, reload and shared links keep the view, and they work
  without JavaScript; no client state to explain.
- **Counts:** one query with the problems per priority per audit. Audits made before the
  merge stage have findings without priority; their cells stay empty instead of showing
  zeros that would be untrue.
- **Duration hint:** "Obično traje 1 do 3 minuta" on the start page is based on measured
  audits (49 with Gemini: 84 to 202 s, median 96 s). It is a general statement before the
  audit starts, not an estimate on the progress screen, where the no-estimate rule stays.
- **Account menu:** avatar with initials; settings and sign-out inside the menu rather
  than as header buttons. A help page ("Kako Squint radi") was left out for now.
- **Settings:** the name and the password can be changed (Better Auth `updateUser`,
  `changePassword` with sign-out on other devices). The email cannot, because changing it
  needs a confirmation email, which is out of scope.
- **No schema changes,** and the query only uses helpers `@squint/db` already exports, so
  the experiment branch (which changes that export line and the audits table) merges
  without conflicts.

## 2026-10-08 — Audit page: report as an inspector

- **Layout:** the report is a list of problems next to a screenshot with the selected
  problem marked on it (from 1024 px; the screenshot panel stays in view while the list
  scrolls). Below 1024 px the screenshot opens inside a problem ("Prikaži na snimku").
  Every finding already stores the position of its element, and seeing where a problem
  is helps more than its selector. Mockups were reviewed with the author on the design
  canvas (report on desktop and phone, progress, failure).
- **Marking elements:** boxes are placed in percent of a container whose proportions come
  from the stored capture size (viewport width × captured height), so they stay right at
  any displayed width and while the image is still loading. A box is at least 16 px, so a
  10 px element is still visible. Elements that cannot be drawn honestly are counted and
  explained instead: no size (hidden), below the captured part of a long page, or the whole
  page (a missing position, or one that covers the page). The screenshot scrolls inside its
  own frame to the highest marked element; the page itself never moves.
- **Device:** a click on a device always shows that device. When another problem is
  selected, the viewer moves to a device where that problem is visible, preferring the one
  clicked last.
- **Color means priority only:** priority dots and boxes use the danger, warning and neutral
  colors; severity is four uncolored bars and a word, so one color never carries two
  meanings.
- **Progress:** the steps with the measured duration of each finished step (from
  `audit_stages`), the substep of the current one ("Deo 3 od 6") and the elapsed time. Still
  no percentage and no estimate (see 2026-09-30). Screenshots and Lighthouse scores are
  shown as soon as they are stored, with a note that problems come at the end.
- **Failure:** the step that failed, the stored error explained in plain words, "Pokušaj
  ponovo" (a new audit of the same address) and the raw error under technical details.
- **Traceability in the report:** a section at the end shows the model, effort, prompt and
  rubric versions, the number of AI calls and the captured widths, the same values that are
  stored in `ai_runs`.
- **Wording:** the Lighthouse categories keep the names "Performanse" and "SEO" (author's
  choice).
- **Old audits** (made before the merge stage, findings without priority) keep the old
  lists; they cannot be grouped into problems without rerunning the merge.

## 2026-10-14 — Labeling scope: groups for the fixtures, a random sample for the pages

- **Problem:** E1 and E2 produced 474 AI problems (267 and 207). Judging every one by hand
  is more than one person can do carefully; after the first pages the author stopped. Marking
  the rest without looking would make the precision a made-up number.
- **Options:** (a) label everything; (b) label one repetition per page; (c) label every
  problem of the fixtures with planted heuristic issues, grouped, and a random sample of the
  public pages.
- **Choice:** (c).
  - **E1:** only the three fixtures with planted heuristic issues (`order-form`,
    `promo-modal`, `product-list`, 124 problems). `pnpm experiment label-groups` writes one
    row per group of problems with the same automatic key (heuristic + element), showing every
    title of the group; a verdict given to a group applies to all its problems. This keeps
    recall over all five repetitions and the manual clusters for stability, with 53 decisions
    instead of 124. The AI findings on the six rule fixtures are not labeled: those fixtures
    test the rules, and the AI is told not to report what the rules measure.
  - **E2:** `pnpm experiment label-sample` draws 6 problems per page (all 6 on example.com)
    with a fixed seed (20261014), 36 problems in total. The precision is estimated from them,
    with a 95 % Wilson interval, which stays within [0, 1] and suits small samples. The total
    over the pages pools the sample, so every page has about the same weight. Stability on
    the pages stays with the automatic key (a lower bound).
  - `pnpm experiment apply-labels` copies the filled-in files into `labels.csv`, which the
    metrics read as before. A group without a cluster name that matches exactly one planted
    issue gets that issue as its cluster: groups describing the same planted issue are the
    same problem, even when the model filed it under different heuristics or elements.
- **Reason:** precision from a random sample with its interval is a standard estimate and
  honest about its uncertainty; full labels are kept where recall and clusters need them.
  The seed, the commands and both filled-in files are in the experiment folders, so the
  selection can be repeated and checked.

## 2026-10-18 — When "the current page is not marked in the navigation" counts

- **Problem:** the model often reports under H1 that the menu does not mark the current page.
  That matters when the menu leads to other pages (users need to know where they are); on a
  one-page site whose menu only scrolls to sections, a marked section is a nice extra, not a
  usability problem. The model cannot tell the two apart: the element list it gets has the
  text, role, position and selector of each link, but not where the link leads.
- **Choice:** a labeling rule (`experiments/README.md`): such a finding is `valid` only when
  the menu links lead to other pages, and `invalid` when they only scroll within the page.
  Links in the fixtures are placeholders (`href="#"`, like every link there) and stand for
  separate pages, so the planted issue `promo-modal-2` stays.
- **Effect on the labels:** six labeled findings are of this kind and all stay `valid`: the
  five matching `promo-modal-2`, and one on fimek.edu.rs, whose menu links lead to other pages
  (`/o-nama.html`, `/studije.html`, …; checked on 2026-10-18).
- **Future work:** a later prompt version could send, for each link, whether it leads to the
  same page or another one, and narrow H1 to menus of separate pages. Prompt v1 is frozen
  because it produced the results, so this needs a new version and new runs.

## 2026-10-20 — Production on a shared server through Coolify

- **Problem:** the app has to run at a public address for the author and a faculty assistant,
  with almost no traffic, at no cost.
- **Options:** (a) an own VPS with plain Docker Compose and Caddy; (b) managed services (a
  PaaS for web and worker, Neon for Postgres, a hosted Redis); (c) a new project in the Coolify
  instance on a friend's Hetzner server, which the author already uses for another project.
- **Choice:** (c), with everything in one Coolify Docker Compose application: web, worker,
  Postgres, Redis and a one-off migration step. Coolify builds the images on the server on every
  push to `main`, routes the domain to `web` and keeps the variables (`docs/deploy.md`).
- **Reason:** no cost, the least new tooling (the author already deploys with it through the
  GitHub App), and web and worker can share the storage volume, which local-disk storage needs
  (2026-09-30). Building with GitHub Actions and pulling the images would take the build load
  off the server, but needs a registry and a Coolify API token; it stays an option if the
  builds turn out to bother the server.
- **Consequences:** the server belongs to someone else and runs other applications, so the
  worker's browser must not reach anything internal (next entry), and every container gets a
  memory and CPU limit (2026-10-25, "Resource limits").

## 2026-10-25 — SSRF protection in layers

- **Problem:** the worker opens any address a user types, in a real browser, on a server shared
  with other applications. Without protection, `http://postgres:5432`, the Hetzner metadata
  service (169.254.169.254), the Coolify panel or a page that loads such addresses in an image,
  an iframe or a redirect would be fetched from inside the server (server-side request
  forgery). The risk was noted when localhost was allowed for fixtures (2026-09-30).
- **One rule** (`packages/shared/src/net`): only ports 80 and 443, and every address the host
  resolves to must be public, i.e. outside every special range known to `ipaddr.js` (loopback,
  private, link-local, carrier-grade NAT, multicast, reserved, IPv6 forms that embed an IPv4
  address) and, for IPv6, inside global unicast 2000::/3. The port rule matters on its own: a
  container can reach the server's own public address, and that traffic never passes the cloud
  firewall, so without it the panel and ports published by other applications would be open.
- **Layers:**
  1. Web, when an audit is started: refused at once with a message (`blocked_url`).
  2. Worker, right before the capture: the same check again, because DNS can answer
     differently by then (`blocked-address`).
  3. Worker, every request of the browser: Chromium runs behind a small HTTP proxy in the
     worker process (`capture/egress-proxy.ts`). It resolves the host itself, applies the rule
     and connects to the very address it checked, so DNS rebinding has no window. HTTPS and
     WebSockets are CONNECT tunnels (never decrypted). A blocked subresource gives the capture
     the note `blocked-requests`; a blocked page (a redirect to an internal address) fails the
     audit with `blocked-address`. WebRTC is kept on the proxy with a Chromium flag.
  4. Network: the stack is not on Coolify's shared network and publishes no ports; Postgres and
     Redis have passwords (see the next entry for what the network cannot do).
- **Why not Playwright's request routing (`context.route`):** Lighthouse opens its own tab in
  the browser's default context (checked in its source: `puppeteer.connect` + `newPage()`),
  which routes never see; after a route allows a request, Chromium resolves the name again;
  WebSockets and service workers need separate handling; and routing turns off the HTTP cache.
  The integration test shows the proxy sees the image, iframe, fetch, WebSocket and service
  worker requests of a page, and Lighthouse's own requests.
- **Local development:** `ALLOW_PRIVATE_URLS=true` turns layers 1 to 3 off entirely (no proxy),
  so fixtures work and captures are made exactly as before. The experiment runner always runs
  this way: its targets come from the researcher's plan, and its captures stay comparable with
  E1 and E2. Production fixes the variable to `false` in the compose file.
- **Not done:** Chromium's own sandbox. In Docker it needs a seccomp profile on the host
  (Playwright's documentation for untrusted sites); a quick test in the worker image without it
  failed. Mitigations: the worker runs as a non-root user, only invited users can start audits,
  and the browser cannot reach internal addresses. Recorded in `future-work.md`.

## 2026-10-25 — Coolify puts web and worker on one network

- **Problem:** the plan was to keep the worker off the web app's network, with one network for
  web, Postgres and Redis and another for the worker, Postgres, Redis and the internet.
- **Finding:** Coolify's documentation does not cover custom networks, so its source was read
  (`bootstrap/helpers/parsers.php`, v4.5.0, the version on the server). For every service
  without `network_mode` it adds every network defined in the file and its own network for the
  resource, and it adds `env_file: .env`, so every container gets every variable. Separate
  networks are only possible in its "Raw" mode, where the proxy labels, the domain and HTTPS
  have to be written by hand.
- **Choice:** the normal mode, with the limitation written down. The worker container shares a
  network with web, Postgres, Redis and Coolify's proxy, and with nothing else on the server.
  Its browser cannot reach any of them (layer 3 above refuses every private address); only the
  worker's own code could, and it does only what the code says. An attacker would first need a
  browser exploit to run code in the worker, and would then have its database access anyway.

## 2026-10-25 — Sign-up only with an invite code

- **Problem:** the deployed app must not be open to anyone: audits use the server and the Gemini
  quota.
- **Options:** (a) `emailAndPassword.disableSignUp` (Better Auth 1.7.7) and accounts created by
  a script in the container; (b) an invite code from the environment, asked for by the
  register form.
- **Choice:** (b). With `SIGNUP_INVITE_CODE` set, the form has a "Pozivni kod" field and a
  Better Auth `hooks.before` on `/sign-up/email` compares it in constant time. The code goes in
  a header, because an unknown body field would have to be declared as a user column. Unset,
  registration stays open (local development); the production compose file requires it.
- **Reason:** the assistant can register on their own, and the register screen stays the one
  shown in the thesis. Better Auth's rate limit (3 sign-up attempts per 10 s per address, on by
  default in production) makes guessing a long random code hopeless.

## 2026-10-25 — Docker images and migrations

- **Worker image:** `node:24.11.1-bookworm-slim` plus `playwright install --with-deps
--only-shell chromium` from the pinned `playwright` package, instead of the official
  Playwright image that CLAUDE.md first suggested. Both were built: **1.51 GB** against **3.89
  GB**. The official image adds Firefox, WebKit and ffmpeg, which the worker never uses; the
  headless shell is exactly what `chromium.launch()` runs headless locally too, and Node is
  pinned to the same version as in development (the official image installs whatever Node 24 is
  current). Cyrillic and Latin Extended text renders correctly with the fonts `--with-deps`
  installs.
- **No build step for the worker:** it runs as `node --import tsx src/index.ts`, as in
  development and in the experiment (2026-09-30, "Workspace packages without a build step");
  `tsx` became a runtime dependency. One process, so SIGTERM reaches the worker directly.
- **Web image:** Next.js `output: "standalone"` with tracing from the repository root: 421 MB,
  no pnpm and no dev dependencies, running as `node`. `next build` imports every route module,
  and `env.ts` threw without the runtime variables; during the build (`NEXT_PHASE`) it now uses
  placeholders, the queue connects on first use instead of on import, and `instrumentation.ts`
  validates the real variables when the server starts.
- **Migrations:** a one-off `migrate` service (the worker image, drizzle-orm's migrator, same
  `__drizzle_migrations` table as drizzle-kit) that web and worker wait for
  (`service_completed_successfully`); Coolify's `exclude_from_hc` keeps the exited container
  from marking the application unhealthy.
- **Shared volume:** both images create `/data/storage` owned by uid 1000, which an empty named
  volume takes over; the web app mounts it read-only, because it only reads.
- **Shutdown:** `stop_grace_period: 5m` and `init: true`. Testing it showed that Playwright
  closes the browser itself on SIGTERM, which made the running audit fail at once; the browser
  is now launched with `handleSIGTERM: false`, and a stopped worker finishes its audit first.

## 2026-10-25 — Resource limits from measured use

- **Measured** locally with the production stack (`docker stats` about every 5 s, demo model,
  an audit of the long Novi Sad article on sr.wikipedia.org, 83 s):

  | Container | Idle    | Peak during the audit           | Limit             |
  | --------- | ------- | ------------------------------- | ----------------- |
  | worker    | 231 MiB | 1,195 MiB, 1.5 cores (mean 1.0) | 2 GiB, 2 cores    |
  | web       | 77 MiB  | 82 MiB                          | 384 MiB, 1 core   |
  | postgres  | 43 MiB  | 48 MiB                          | 256 MiB, 0.5 core |
  | redis     | 7 MiB   | 7 MiB                           | 64 MiB, 0.25 core |

- **Choice:** limits well above the measured use, because an exceeded memory limit kills the
  container (for the worker, the audit), and ad-heavy pages (blic.rs, 2,000+ requests) can need
  more than an element-heavy one. A limit is a ceiling, not a reservation: idle, the whole stack
  uses about 360 MB. One audit at a time (`concurrency: 1`) bounds the peak. Files: about 2.5 MB
  per audit (348 MB for 141 audits locally).

## 2026-10-25 — Backups prepared, not switched on

- **Prepared:** a `postgres-backups` volume and a tested command for a Coolify scheduled task
  that runs `pg_dump` in the Postgres container every night and keeps a week of compressed
  dumps (`docs/deploy.md`). Coolify's built-in backups are documented for databases created as
  Coolify resources of their own, not for one inside a Docker Compose application, and such a
  separate database would sit on the shared network the stack must stay off.
- **Decision (2026-10-27, the author):** the task is not switched on. Production data (accounts
  and audits) has no value of its own: the thesis results are in `experiments/`, and any audit
  can be run again. Switching it on later is one scheduled task, with nothing to change in the
  code or the compose file.
- **If switched on:** the dumps stay on the same server, so they cover a bad migration or a
  mistake, not the loss of the server.

## 2026-10-27 — Domain, Coolify build settings and measured use on the server

- **Domain:** `squint.kivos.dev` from the first deploy instead of a temporary `sslip.io`
  address, so HTTPS works from the start. The Cloudflare record is "DNS only": the certificate
  comes from Let's Encrypt through Coolify's proxy, and the app sees the visitor's real address,
  which the sign-in and sign-up rate limit is keyed on. Checked: with a different made-up
  `X-Forwarded-For` on every request, the fourth failed sign-in within 10 s still got 429.
- **GitHub App of the author's account:** the Coolify team's app belongs to another GitHub
  account and cannot see a private repository of this one. A separate app was installed for
  this repository only.
- **Build settings:** Coolify's build runs `docker compose build` with only the variables
  marked "Buildtime", and Compose checks the required `${VAR:?}` variables while building, so
  they must stay buildtime variables. By default Coolify also adds an `ARG` line per buildtime
  variable to every Dockerfile and passes the values into the build; the images use none, and
  build arguments used in a build can be read from the image history. "Build arguments" is set
  to manual (Advanced), so the values only fill in the compose file.
- **Measured on the server** (an audit of www.fimek.edu.rs with Gemini, 2:29, 6 of 6 AI calls,
  138 problems): the worker container used at most 924 MiB (cgroup `memory.peak`) and on average
  0.46 cores over the 203 s of the measurement (about 0.6 during the audit itself). The author's
  account has no terminal on the server, only in the containers, so the container's own cgroup
  counters replaced `docker stats`. The limits of 2026-10-25 stay: the 2 GiB limit is more than
  twice the peak.

## 2026-10-30 — Report no longer shows how it was made

- **Problem:** the report ended with "Kako je napravljen ovaj izveštaj": model ID, thinking
  level, prompt and rubric versions, AI call count, screen widths and capture notes. The people
  who read the report (freelancers, agencies, their clients) cannot use any of it, and it made
  the page look technical.
- **Choice (the author):** the section is removed from the report. Only the report view had it,
  so audits from before the merge stage (shown in the older list view) never did.
- **Traceability is unchanged:** every AI call is still stored in `ai_runs` with the model,
  prompt and rubric versions, effort, request and raw response, and the experiment exports
  them with the findings. Warnings for failed AI calls and the demo notice stay in the report,
  because they change how the findings should be read.

## 2026-10-30 — Slower scrolling and parallax backgrounds in the capture

- **Problem:** on real sites parts of the screenshot were empty. On www.strelagroup.com
  (1440 px) 54 elements below the first screen were still invisible (`opacity: 0`) after the
  scroll, and the "O nama" section, drawn on a `background-attachment: fixed` background, was
  missing entirely.
- **Causes:** reveal-on-scroll scripts often act only once scrolling has paused for a moment,
  and steps of a whole viewport with 150 ms between them never paused long enough. Chromium
  does not draw fixed backgrounds below the first screen in full-page screenshots.
- **Options:** slower scrolling; screenshots taken while scrolled to each segment (sticky
  headers repeat, element boxes no longer map onto one image); forcing known animation
  libraries to their end state (depends on the library, changes more of the page).
- **Choice:** steps of half a viewport with 400 ms on each, then up to 2 s at the bottom for
  the network to go quiet; before the screenshot, fixed backgrounds are switched to `scroll`
  (no layout change, the section is drawn where a visitor sees it while scrolling). The
  values are constants in `capture/config.ts`, like the other capture settings.
- **Cost:** 10 to 11.5 s per viewport on that page. Two capture tests reproduce both problems
  and failed before the change.
- **Effect on results:** experiments E1 and E2 were captured with the old settings. The
  fixtures have neither reveal effects nor fixed backgrounds, so their captures do not change.

## 2026-10-30 — Prompt v2: the date of the audit

- **Problem:** in an audit of www.strelagroup.com the AI reported "© 2026" in the footer as a
  year in the future, on both viewports. The model does not know today's date and takes its
  training cutoff for it.
- **Choice:** the request now starts with `Date of the audit: YYYY-MM-DD` (calendar day in
  Europe/Belgrade, one date for all calls of an audit), and a new prompt version `v2` adds two
  sentences to `system.md`: use that date, and dates up to it are not in the future. The rubric
  is unchanged. `v1` stays as it was, because experiments E1 and E2 used it; every `ai_runs` row
  records which version it used.
- **Not changed (the author, same day):** the same AI problem reported once for desktop and
  once for phone stays as two findings; page-level findings are still never merged.
- **Effect on results:** E1 and E2 measure `v1`. Claims about `v2` would need a new run.
