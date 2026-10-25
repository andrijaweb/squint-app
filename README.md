# Squint

A web app that audits the UI/UX of a website: it captures a page, runs deterministic
checks and an AI heuristic evaluation, and produces a prioritized report. Bachelor's
thesis project.

**Current state:** milestone 4. Every part of the system is connected (auth, API, queue,
worker, database, storage, progress UI). Capturing (Chromium at three widths, plus
Lighthouse), checking (axe-core, Lighthouse and custom rules) and the AI heuristic
evaluation (Nielsen's heuristics, Gemini via the AI SDK) are real, and the audit page
shows the scores, rule and AI findings and screenshots. The merging stage is still a
placeholder that only waits. See [docs/devlog.md](docs/devlog.md).

## Requirements

- Node.js 24 (see `.nvmrc`)
- pnpm 10.26 (`corepack enable` picks the version from `package.json`)
- Docker (Docker Desktop on Windows/macOS)
- About 120 MB of disk for Chromium, which `pnpm install` downloads automatically
  (Playwright, into its own cache folder)

## Setup

```bash
git clone <repo-url> squint && cd squint
cp .env.example .env
# set BETTER_AUTH_SECRET in .env, e.g. to the output of: openssl rand -base64 32
docker compose up -d     # Postgres and Redis
pnpm install             # also installs Chromium for the worker
pnpm db:migrate          # create the tables
pnpm dev                 # web on http://localhost:3000 + worker
```

Open http://localhost:3000, register, and submit a URL on the dashboard. The audit
goes through every stage and ends in `done` after 15–40 seconds, depending on the page.

## Commands

| Command                | What it does                                                 |
| ---------------------- | ------------------------------------------------------------ |
| `docker compose up -d` | Start Postgres (5432) and Redis (6379)                       |
| `pnpm dev`             | Run the web app and the worker with reload on change         |
| `pnpm test`            | Unit and integration tests (Vitest; uses a real Chromium)    |
| `pnpm lint`            | ESLint                                                       |
| `pnpm typecheck`       | TypeScript in every package                                  |
| `pnpm format`          | Prettier                                                     |
| `pnpm db:generate`     | Generate a migration after changing `packages/db/src/schema` |
| `pnpm db:migrate`      | Apply migrations                                             |
| `pnpm fixtures:serve`  | Serve fixture pages at http://127.0.0.1:4000/                |

## Project layout

```
apps/web          Next.js: UI, API routes, auth (never runs analysis)
apps/worker       audit pipeline, consumes jobs from Redis
packages/db       Drizzle schema and migrations
packages/shared   Zod schemas and types shared by web and worker
packages/storage  StorageProvider interface and local disk implementation
fixtures/         static test pages with documented, planted issues
scripts/          helper scripts (fixture server; experiment runner later)
docs/             thesis documentation: decisions, architecture, devlog, sources
```

## Configuration

All variables are listed with comments in [.env.example](.env.example). Web, worker
and drizzle-kit all read the single `.env` in the repository root; variables set in
the real environment take precedence.

**AI evaluation:** by default (`AI_PROVIDER=mock`) a demo model answers with one clearly
marked demo finding per call, so everything runs without an API key or cost. For the
real evaluation create a free API key in [Google AI Studio](https://aistudio.google.com)
(no billing needed), set `AI_PROVIDER=google`, `GOOGLE_GENERATIVE_AI_API_KEY` and
`AI_MODEL=gemini-3.5-flash-lite` and restart the worker. The free tier allows about 80
audits a day with Flash-Lite models (6 calls each) and only 3 with Flash models; on the
free tier Google may use what is sent to improve its products. Every call is stored in the
`ai_runs` table with its model, prompt version, thinking level, request, response and
token usage.

Uploaded and generated files go to `STORAGE_LOCAL_DIR` (default `./.data/storage`,
relative to the repository root, git-ignored).

## Development notes

- **Audit a fixture:** run `pnpm fixtures:serve` in a second terminal and submit e.g.
  `http://127.0.0.1:4000/missing-labels/`. Each fixture's `expected.json` lists what
  the rules should find.
- **Rule thresholds** live in `apps/worker/src/rules/config.ts`, report text in
  `apps/worker/src/rules/texts.ts`.
- **Prompts** live in `apps/worker/src/evaluate/prompts/<version>/`. A version used for
  results is never edited; see the README in that folder.
- **Try the failed state:** start with `NOOP_FAIL_AT=evaluating pnpm dev` (or set it in
  `.env`) and the pipeline fails in that stage on purpose.
- **Regenerate the Better Auth schema** after changing `apps/web/src/lib/auth.ts`:
  `pnpm dlx auth@1.7.7 generate --config apps/web/src/lib/auth.ts --adapter drizzle --dialect postgresql --output packages/db/src/schema/auth.ts`,
  then `pnpm db:generate`.
- **Never use `drizzle-kit push`;** always generate and commit a migration.

## Troubleshooting

- `Invalid environment variables` on start: `.env` is missing or incomplete; compare it
  with `.env.example`.
- `ECONNREFUSED` to 5432 or 6379: Docker is not running, or `docker compose up -d` was
  not run.
- Creating an audit shows an error and the audit is marked failed: Redis was not
  reachable at that moment.
- `Executable doesn't exist` from Playwright: Chromium is missing; run
  `pnpm --filter @squint/worker exec playwright install chromium`.
- An audit fails in "Snimam stranicu" with `HTTP 403`: the site blocks headless
  browsers. This is shown on purpose rather than worked around.
- Starting an audit of a fixture (or any localhost address) says the address leads to an
  internal network: `ALLOW_PRIVATE_URLS=true` is missing from `.env`. Without it the app
  blocks internal addresses, as it does in production.

## Deployment

Production runs on a shared server through Coolify; see [docs/deploy.md](docs/deploy.md).
