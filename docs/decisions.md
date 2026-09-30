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
