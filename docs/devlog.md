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
