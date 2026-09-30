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
