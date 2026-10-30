# CLAUDE.md

Project instructions for Claude Code. Read this fully before writing any code.

## What this project is

My bachelor's thesis project: a web app that audits the UI/UX of a website.
Given a URL, it captures the page, runs deterministic checks (accessibility,
visual consistency), runs a heuristic evaluation with a multimodal AI model,
merges the findings, and produces a report with prioritized recommendations.

The written thesis includes an experimental evaluation (precision, recall and
stability of findings), so the system must produce **reproducible and
traceable** results, not just working output.

Priorities, in this order:

1. The analysis pipeline works end to end.
2. Results are reproducible and traceable to the exact prompt and model.
3. The code is simple enough that I can explain every part at my defense.

Polish, extra features and infrastructure come after these. This project has a
deadline. Prefer the simplest solution that satisfies the requirement.

## Stack

- **Monorepo:** pnpm workspaces
- **Web:** Next.js (App Router), TypeScript, Tailwind, shadcn/ui (`apps/web`). UI follows
  `docs/design-system.md`: tokens in `globals.css`, and the UI must pass Squint's own
  rules (6 font sizes, 8 spacing steps, 44 px targets, AA contrast)
- **Auth:** Better Auth, email + password only, Drizzle adapter
- **Worker:** plain TypeScript Node process, no framework (`apps/worker`)
- **DB:** PostgreSQL + Drizzle ORM, schema in `packages/db` (always generate
  migrations, never `push` in committed work)
- **Queue:** Redis + BullMQ
- **Capture:** Playwright (Chromium)
- **Deterministic checks:** `@axe-core/playwright`, Lighthouse, custom rules
- **AI:** Vercel AI SDK with the Google provider (Gemini, free tier); structured
  output validated by Zod. Switched from Anthropic on 2026-10-04 (see
  `docs/decisions.md`); a mock provider runs without an API key
- **Storage:** local disk for screenshots and other audit files, in dev and in production,
  behind a `StorageProvider` interface (`put`, `get`, `delete`, `getReadUrl`).
  The implementation is picked by `STORAGE_DRIVER` (only `local` for now).
- **Validation:** Zod, shared schemas in `packages/shared`
- **Tests:** Vitest
- **Local infra:** Docker Compose (Postgres, Redis), every image pinned to an
  exact version, never `latest`

## Layout

```
apps/web          Next.js: UI, API routes, auth
apps/worker       analysis pipeline (the only package that launches a browser) and the
                  experiment runner (src/experiment)
packages/db       Drizzle schema + migrations (shared by web and worker)
packages/shared   Zod schemas, Finding types, status enums, rubric types
packages/storage  StorageProvider interface + LocalStorage (used by web and worker)
fixtures/         static test pages with documented, deliberately planted issues
scripts/          fixture server (used by tests and the experiment)
experiments/      raw results of every experiment run (never overwritten)
docs/             thesis documentation (see "Thesis documentation")
```

## Architecture

- `apps/web` **never** runs analysis and never imports Playwright. It creates an
  audit row and enqueues a job.
- `apps/worker` is the only package that launches a browser. Its worker process consumes
  jobs, runs the pipeline, writes results, and updates status after each stage.
  `pnpm experiment` runs the same `runAudit()` in its own process, without the queue, so no
  worker can take an experiment audit (see `docs/decisions.md`).
- Frontend polls `GET /api/audits/:id` every ~2s for status and results.
- Stored files use keys of the form `audits/<auditId>/...`. The web app serves
  them through `GET /api/files/[...key]`, which checks that the logged-in user
  owns that audit. Web and worker must see the same storage directory.
- SSRF protection (`docs/decisions.md`, 2026-10-25): one rule in `@squint/shared/net` (ports
  80/443, public addresses only), applied by the web app when an audit starts, by the worker
  before the capture, and to every browser request through the egress proxy
  (`apps/worker/src/capture/egress-proxy.ts`). `ALLOW_PRIVATE_URLS=true` turns all of it off
  for local development; the experiment always runs without it.
- Production: one Coolify Docker Compose application (`docker-compose.prod.yml`) on a shared
  server; setup and operation in `docs/deploy.md`.
- Audit status: `queued → capturing → checking → evaluating → merging → done`,
  or `failed` with an error message stored on the audit.

### Progress display

The progress UI shows only information that is actually true. **No percentage
bar and no estimated time remaining**, because both would be derived from
guessed stage weights. (Recorded in `docs/decisions.md`.)

- The full list of stages is visible from the start. Finished stages show a
  check mark, the current stage shows a spinner, future stages are muted.
- The current stage shows a substep counter when the count is known, e.g.
  "Analiziram dizajn pomoću AI modela (3/6)". The worker writes
  `substepDone` and `substepTotal` to the audit after each substep.
- Elapsed time since the audit started is shown and ticks every second.
- A `failed` audit shows which stage failed and the stored error message.
- The worker records `startedAt` and `finishedAt` for every stage in an
  `audit_stages` table. This data is used in the thesis to report stage
  durations, and later may justify an estimate based on measured values.

### Pipeline stages

Each stage is a module with typed input and output (Zod schemas in
`packages/shared`) and can be run and tested in isolation.

1. **capture** — Load the page at viewports 1440, 768 and 390 px wide. Save
   full-page screenshots to storage. Extract a compact DOM summary of visible
   elements: tag, role, short text, bounding box, font size, line height,
   color, background color, and a stable selector. Enforce a page-load timeout.
2. **rules** — Deterministic checks, each a function returning `Finding[]`:
   axe-core (WCAG 2.1 AA tags), Lighthouse scores, touch targets smaller than
   44×44 CSS px on the 390 viewport, skipped heading levels, multiple `h1`,
   inconsistent type scale (too many distinct font sizes), inconsistent spacing.
3. **evaluate** — AI heuristic evaluation based on Nielsen's heuristics. Input:
   screenshot segment + compact DOM summary + rubric. Output: structured
   findings validated by Zod. The generation configuration (model, effort as
   Gemini's thinking level, provider options; temperature only if one is sent)
   is always written to `ai_runs`. Temperature is not sent: Google recommends
   the default for Gemini 3 models. Evaluation is split into heuristic groups
   (configurable) rather than one giant prompt.
4. **merge** — Deduplicate findings (same selector + same category), compute
   priority from severity and frequency. Duplicates are **marked**
   (`duplicateOfId`), never deleted, so every raw AI finding stays in the
   database with its `aiRunId`. Every finding keeps its `source`.
5. **report** — Report view in the web app.

### Finding (shared type)

`id, auditId, aiRunId (nullable, FK to ai_runs; null for rule findings),
source ('rule' | 'ai'), category, heuristic (nullable), severity (1–4),
viewport, selector (nullable), bbox (nullable), title, description,
recommendation, evidence (json, e.g. measured contrast ratio),
promptVersion (nullable)`

## Reproducibility rules (non-negotiable)

- Every AI call stores (in `ai_runs`): model ID, prompt version, rubric
  version, effort, temperature (null when none is sent), the request, the
  full raw response, token usage, and timestamp. Failed calls are stored too.
- Prompts and the rubric live in versioned folders:
  `apps/worker/src/evaluate/prompts/v1/`, `v2/`, … **Never edit a version that
  has already been used for results.** Create a new version instead.
- The model ID comes from the `AI_MODEL` env variable. Never hardcode it.
- The experiment script must rerun the same URL N times and export all findings
  to CSV with run IDs, so stability can be measured.

## Fixtures

`fixtures/<name>/index.html` is a small static page with deliberately planted
issues. `fixtures/<name>/expected.json` lists every planted issue (category,
selector, description). Fixtures are served by a tiny local static server and
are used both by tests and by the experiment, because on them the ground truth
is known exactly.

## Out of scope (do not build unless I ask)

Email verification and sending email, roles and permissions, payments,
multi-page crawling, auto-fixing code, i18n.

The app is deployed (milestone 7, `docs/deploy.md`). Keep it that way: all configuration
comes from env variables, no hardcoded hosts or absolute paths, and every new variable goes
into `.env.example`, `docker-compose.prod.yml` and the table in `docs/deploy.md`.

## Commands

Keep this section updated.

```bash
docker compose up -d   # postgres, redis
pnpm dev               # web (http://localhost:3000) + worker
pnpm test              # unit + integration tests (Vitest, *.test.ts next to the code;
                       #   capture tests run a real Chromium and the fixture server)
pnpm lint              # ESLint 10, type-aware
pnpm typecheck         # tsc in every package (+ next typegen for web)
pnpm format            # Prettier
pnpm db:generate       # generate Drizzle migration
pnpm db:migrate        # apply migrations
pnpm fixtures:serve    # serve fixture pages at http://127.0.0.1:4000/
pnpm experiment run <name>      # audits of experiments/<name>/plan.json; run again to continue
pnpm experiment export <name>   # raw results → CSV files in experiments/<name>/ (written once)
pnpm experiment metrics <name>  # metrics.json + metrics.md from the exported files and labels.csv
pnpm experiment label-groups <name> <target,...>  # one row per group of the same AI problem
pnpm experiment label-sample <name> <n> <seed>    # random sample of n AI problems per target
pnpm experiment apply-labels <name>               # labeled groups/sample → labels.csv
                                # a name starting with dry- uses the demo model, in .data/experiments/
docker compose -p squint-prod … up -d --build   # local trial of the production stack, see docs/deploy.md
```

Next.js 16.3 ships its docs in `apps/web/node_modules/next/dist/docs/`; read
them for Next.js APIs (see `apps/web/AGENTS.md`).

## Environment

`.env.example` must list every variable with a comment:
`DATABASE_URL, REDIS_URL, STORAGE_DRIVER, STORAGE_LOCAL_DIR, ALLOW_PRIVATE_URLS,
BETTER_AUTH_SECRET, BETTER_AUTH_URL, SIGNUP_INVITE_CODE, AI_PROVIDER,
GOOGLE_GENERATIVE_AI_API_KEY, AI_MODEL, AI_EFFORT, AI_MIN_CALL_INTERVAL_MS,
EXPERIMENT_OWNER_EMAIL`

`ALLOW_PRIVATE_URLS=true` is needed locally (fixtures are on 127.0.0.1); without it, web and
worker refuse internal addresses. `SIGNUP_INVITE_CODE`, when set, makes the register form ask
for it; production requires it. In production the passwords and `BETTER_AUTH_SECRET` come from
Coolify's generated `SERVICE_PASSWORD_*` variables (`docker-compose.prod.yml`).

`pnpm experiment` reads `.env` and then `.env.experiment` (git-ignored), whose values win
there, e.g. `AI_PROVIDER=google` while web and worker stay on the mock. Its audits belong to
the account `EXPERIMENT_OWNER_EMAIL`.

`STORAGE_LOCAL_DIR` defaults to `./.data/storage` (git-ignored); a relative
path is resolved from the repository root, so web and worker use the same
folder. In production it should be an absolute path on a volume both share.

Default `AI_MODEL=gemini-3.5-flash-lite` (checked against the Gemini models API on
2026-10-04). On the free tier Flash-Lite models allow 500 requests a day, Flash models
only 20, and one audit makes 6. `AI_PROVIDER=mock` (the default) runs a demo model with
no API calls; `google` needs `AI_MODEL` and `GOOGLE_GENERATIVE_AI_API_KEY`, which the
worker checks at startup. `AI_EFFORT` (`minimal | low | medium | high`) defaults to
`medium`; `AI_MIN_CALL_INTERVAL_MS` (default 15000) spaces the calls for the
per-minute limits. On the free tier Google may use what is sent to improve its
products, so audit only public pages with it.

## Working rules

1. **Plan before coding.** For any non-trivial task, propose a plan (files to
   touch, schema changes, tests) and wait for my approval.
2. **Check library docs for the installed version.** AI SDK, Better Auth,
   Lighthouse and Playwright APIs change often. Do not rely on memory; look up
   the API for the version in `package.json`.
3. **No abstraction without a reason.** The only planned interfaces are a
   storage provider and the AI model provider. Everything else stays concrete
   until there is a second real use.
4. **Tests are part of the work.** Every rule and the merge logic get unit
   tests. Fixtures cover integration.
5. **Explain non-obvious decisions** in a short comment or in the PR summary. I
   must be able to defend every part of this code at my thesis defense.
6. **Keep thesis documentation current** as described in the next section.
7. **Commits:** Conventional Commits, small and focused.
8. **Ask instead of assuming** when a requirement is ambiguous.
9. **Language:** talk to me in Serbian (Latin script). Code, identifiers,
   comments and commit messages in English. User-facing UI text and report
   text in Serbian, kept in one module so English can be added later.

## Thesis documentation

The written thesis is built from these files, so they are part of the work,
not an afterthought. Keep them short and factual: they are raw material for
the thesis, not finished prose. English is fine.

- `docs/decisions.md` — every significant decision: date, problem, options
  considered, choice, reason. One short entry each.
- `docs/architecture.md` — the current architecture with Mermaid diagrams:
  component diagram, sequence diagram of the audit flow, ER diagram of the
  database. Update whenever the structure changes.
- `docs/devlog.md` — one entry per finished milestone or significant task: what
  was built, problems encountered, how they were solved. Include non-obvious
  bugs and dead ends; they are the most valuable part.
- `docs/sources.md` — every external source actually used: official docs,
  standards (e.g. WCAG 2.1), papers, articles. Title, URL, date accessed, and
  what it was used for.
- `docs/future-work.md` — ideas deliberately left outside the thesis scope, for
  the "future work" section of the thesis.
- `experiments/<date>-<name>/` — raw CSV output, the prompt version used, and a
  short README describing setup and results. Never overwrite earlier runs.

At the end of each milestone, before the final commit, update `devlog.md` and,
if relevant, `architecture.md`, `decisions.md` and `sources.md`. When a
milestone adds or changes a user-facing screen, remind me to take screenshots
for the thesis.

## Known pitfalls

- Lighthouse needs Chrome with a remote debugging port. Launch Playwright's
  Chromium with `--remote-debugging-port` and point Lighthouse at that port.
  Lighthouse is ESM-only.
- The worker Docker image is `node:24` slim plus the Chromium headless shell
  (`playwright install --with-deps --only-shell chromium` from the pinned `playwright`
  package), not the official Playwright image (3.89 GB against 1.51 GB; `docs/decisions.md`).
  Pin the Node image to the version in `.nvmrc`.
- Playwright closes the browser on SIGTERM unless launched with `handleSIGTERM: false`; the
  worker needs it to finish an audit when Docker stops the container.
- `next build` imports every route module without runtime variables: `apps/web/src/lib/env.ts`
  uses placeholders while `NEXT_PHASE` is the build, and nothing may connect to Postgres or
  Redis on import (the BullMQ queue is created on first use).
- Coolify adds every network in the compose file, its own network and `env_file: .env` to every
  service, so services cannot be separated by network, and every container sees every
  variable. Docker Compose rejects Coolify's `exclude_from_hc`; the local trial removes it.
- Coolify builds with only the variables marked "Buildtime", and Compose checks required
  `${VAR:?}` variables while building, so those stay buildtime. "Build arguments" (Advanced)
  is set to manual, otherwise Coolify adds `ARG` lines to the Dockerfiles and passes every
  buildtime variable, passwords included, into the image build.
- Lighthouse's trace engine depends on `legacy-javascript` and `third-party-web` as "latest";
  they are pinned with `overrides` in `pnpm-workspace.yaml`, because any `pnpm add` would
  otherwise re-resolve them (0.0.4 broke Lighthouse).
- Better Auth rejects requests whose `Origin` differs from `BETTER_AUTH_URL` (`INVALID_ORIGIN`),
  e.g. `127.0.0.1` against `localhost`.
- Full-page screenshots can be very tall. Split them into viewport-height
  segments before sending to the model, and respect the model's image size
  limits.
- Never store screenshots in Postgres; store the storage key only.
- Next.js reads `.env` only from `apps/web`; the root `.env` is loaded in
  `apps/web/next.config.ts`. Web and worker processes run from different
  folders, so never resolve paths from `process.cwd()` without care.
- BullMQ 6 loads `ioredis` lazily; keep `enableOfflineQueue: false` on the
  web-side `Queue` so a Redis outage fails fast instead of hanging requests.
- Tooling pins: TypeScript 6 (typescript-eslint does not support 7 yet),
  ESLint 10 without `eslint-config-next` (see `docs/decisions.md`).
- Functions passed to Playwright's `page.evaluate()` break under tsx with
  `__name is not defined`. Browser-side code lives in `*.browser.js` files (plain
  JavaScript, `// @ts-check`) and is evaluated as a string; see
  `apps/worker/src/capture/page-scripts.ts`.
- `playwright` is pinned to an exact version (1.63.0); `pnpm install` installs the
  matching Chromium through the worker's `postinstall`.
- AI SDK 7 drops the provider's response body unless `generateText` gets
  `include: { responseBody: true }`; the body is in `result.finalStep.response`.
  `ai_runs.raw_response` depends on it.
- Prompt files (`apps/worker/src/evaluate/prompts/`) are excluded from Prettier and
  hashed in `manifest.json`; `prompt.test.ts` fails if a file changes. Only a version
  never used for results may get a new hash.
- The fake-`fetch` test in `evaluate.test.ts` shows the exact request the Google
  provider sends (thinking level, image resolution, JSON schema, no temperature);
  update it when the provider options change.
- Gemini caches a shared request prefix on its own (implicit caching), but only from
  4,096 tokens (Gemini 3); short pages are never cached. Keep the shared part (system
  prompt, screenshots, element list) first and the heuristics last.
- `next dev` (Turbopack) may keep serving old CSS after a class is added only in a
  `.tsx` file; the class then has no effect. Changing the content of `globals.css`
  (and changing it back) makes Tailwind scan again. Production builds are not affected.
- Chromium leaves `background-attachment: fixed` (parallax) sections blank in full-page
  screenshots; the capture switches them to `scroll` first. Reveal-on-scroll scripts need a pause
  on each scroll step (`capture/config.ts`).
- Cookie banners and popups can cover content. Log when detected; do not try
  to solve this until the core pipeline works.
