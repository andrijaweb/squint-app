# Squint

A web app that audits the UI/UX of a website: it captures a page, runs deterministic
checks and an AI heuristic evaluation, and produces a prioritized report. Bachelor's
thesis project.

**Current state:** milestone 1, the walking skeleton. Every part of the system is
connected (auth, API, queue, worker, database, storage, progress UI), but the pipeline
stages are placeholders that only wait. See [docs/devlog.md](docs/devlog.md).

## Requirements

- Node.js 24 (see `.nvmrc`)
- pnpm 10.26 (`corepack enable` picks the version from `package.json`)
- Docker (Docker Desktop on Windows/macOS)

## Setup

```bash
git clone <repo-url> squint && cd squint
cp .env.example .env
# set BETTER_AUTH_SECRET in .env, e.g. to the output of: openssl rand -base64 32
docker compose up -d     # Postgres and Redis
pnpm install
pnpm db:migrate          # create the tables
pnpm dev                 # web on http://localhost:3000 + worker
```

Open http://localhost:3000, register, and submit a URL on the dashboard. The audit
goes through every stage and ends in `done` after about 10 seconds.

## Commands

| Command                | What it does                                                 |
| ---------------------- | ------------------------------------------------------------ |
| `docker compose up -d` | Start Postgres (5432) and Redis (6379)                       |
| `pnpm dev`             | Run the web app and the worker with reload on change         |
| `pnpm test`            | Unit tests (Vitest)                                          |
| `pnpm lint`            | ESLint                                                       |
| `pnpm typecheck`       | TypeScript in every package                                  |
| `pnpm format`          | Prettier                                                     |
| `pnpm db:generate`     | Generate a migration after changing `packages/db/src/schema` |
| `pnpm db:migrate`      | Apply migrations                                             |
| `pnpm fixtures:serve`  | Serve fixture pages at http://localhost:4000/                |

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

Uploaded and generated files go to `STORAGE_LOCAL_DIR` (default `./.data/storage`,
relative to the repository root, git-ignored).

## Development notes

- **Try the failed state:** start with `NOOP_FAIL_AT=evaluating pnpm dev` (or set it in
  `.env`) and the placeholder pipeline fails in that stage.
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
