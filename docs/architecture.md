# Architecture

State after milestone 7 (deploy, 2026-10-25). Every pipeline stage is real, the experiments
E1 (fixtures) and E2 (public pages) are run and labeled, the web app follows
`docs/design-system.md`, and the app runs in production on a shared server through Coolify
(see "Production" at the end).

## Components

```mermaid
flowchart LR
    browser["Browser<br/>(React UI)"]

    subgraph web["apps/web (Next.js)"]
        ui["Pages: login, register,<br/>dashboard, settings, audit page"]
        api["API routes<br/>/api/auth/*, /api/audits,<br/>/api/audits/:id, /api/files/*"]
        auth["Better Auth"]
    end

    subgraph worker["apps/worker"]
        consumer["BullMQ Worker<br/>concurrency 1"]
        experiment["pnpm experiment<br/>(own process, no queue)"]
        pipeline["runAudit()<br/>capturing → checking →<br/>evaluating → merging"]
        chromium["Headless Chromium<br/>(Playwright)"]
        model["EvaluationModel<br/>(AI SDK LanguageModel:<br/>Google or mock)"]
    end

    site(("Audited website"))
    gemini(("Gemini API<br/>free tier (AI_MODEL)"))

    pg[("PostgreSQL<br/>users, sessions, audits, audit_stages,<br/>captures, findings, ai_runs, experiments")]
    redis[("Redis<br/>BullMQ queue 'audits'")]
    disk[("Local disk<br/>STORAGE_LOCAL_DIR")]
    results[("experiments/{name}/<br/>plan, CSV, labels, metrics")]

    browser -- "HTTP, polling every 2 s" --> ui
    browser --> api
    api --> auth
    auth --> pg
    api -- "insert audit, read progress" --> pg
    api -- "enqueue { auditId }" --> redis
    api -- "read files (owner only)" --> disk
    redis -- "job" --> consumer
    consumer --> pipeline
    experiment -- "runAudit() per repetition" --> pipeline
    experiment -- "experiment, audits with rep" --> pg
    experiment -- "read plan, write CSV and metrics" --> results
    pipeline -- "status, stages, substeps" --> pg
    pipeline -- "capture" --> chromium
    chromium -- "load page at 1440 / 768 / 390 px" --> site
    pipeline -- "screenshots, DOM summaries, axe and Lighthouse reports" --> disk
    pipeline -- "rule and AI findings, ai_runs" --> pg
    pipeline -- "6 calls: 2 viewports × 3 heuristic groups" --> model
    model -- "AI_PROVIDER=google" --> gemini
```

Shared code lives in workspace packages that both apps import:

| Package            | Contents                                                                                                                            |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `packages/shared`  | Zod schemas: audit status and stages, job payload, URL input, `Finding`, capture input/output and DOM summary, rubric and AI output |
| `packages/db`      | Drizzle schema (auth tables + our tables), migrations, `createDb()`                                                                 |
| `packages/storage` | `StorageProvider` interface, `LocalStorage`, storage key helpers                                                                    |

Rules: the web app never runs analysis; the worker is the only process that launches a
browser. Postgres is the single source of truth; the job carries only the
audit ID.

## Audit flow

```mermaid
sequenceDiagram
    actor U as User
    participant B as Browser
    participant W as apps/web
    participant DB as PostgreSQL
    participant Q as Redis (BullMQ)
    participant K as apps/worker
    participant AI as AI model

    U->>B: enters URL, submits
    B->>W: POST /api/audits { url }
    W->>W: check session, validate URL (Zod), refuse internal addresses (SSRF layer 1)
    W->>DB: insert audit (status = queued)
    W->>Q: add job { auditId }, jobId = auditId
    W-->>B: 201 { id }
    B->>B: navigate to /audits/:id

    Q->>K: job
    K->>DB: set startedAt
    K->>DB: status = capturing, insert audit_stages(startedAt)
    K->>K: resolve and check the address again, start the egress proxy (SSRF layers 2 and 3)
    loop each viewport: 1440, 768, 390 px (steps 1–3 of 4)
        K->>K: new browser context, load page, scroll, collect DOM summary
        K->>K: full-page screenshot + viewport-height segments → storage
        K->>K: run axe-core on the same page → axe report → storage
        K->>DB: substepDone / substepTotal (1/3, 2/3, 3/3)
    end
    K->>K: Lighthouse (mobile) via the debugging port → compact report → storage
    K->>DB: substepDone = 4/4
    K->>DB: insert captures (one row per viewport) + lighthouse_runs, audit_stages.finishedAt
    K->>DB: status = checking, insert audit_stages(startedAt)
    K->>K: read DOM summaries, axe reports, Lighthouse report; runRules() (pure functions)
    K->>DB: insert findings (source = rule), audit_stages.finishedAt
    K->>DB: status = evaluating, insert audit_stages(startedAt)
    loop viewports 1440, 390 × heuristic groups (6 calls, in sequence)
        K->>K: segments + element list + heuristics (prompt v1)
        K->>AI: generateText, structured output, thinking level (calls ≥ 15 s apart)
        AI-->>K: findings JSON (or error)
        K->>DB: insert ai_runs (also on failure), findings (source = ai), substep n/6
    end
    K->>DB: audit_stages.finishedAt
    K->>DB: status = merging, insert audit_stages(startedAt)
    K->>DB: read findings (+ heuristic group from ai_runs), captures, successful ai_runs
    K->>K: mergeFindings(): duplicates and priorities (pure function)
    K->>DB: update findings.duplicate_of_id / priority (one transaction), audit_stages.finishedAt
    K->>DB: status = done, finishedAt

    loop every 2 s until done or failed
        B->>W: GET /api/audits/:id
        W->>DB: audit + stages + captures + findings (owner only)
        W-->>B: progress JSON
    end

    Note over K,DB: On error: status = failed, error message stored,<br/>open stage closed. The failed stage is the last<br/>row in audit_stages.
```

If Redis is down when an audit is created, `POST /api/audits` returns 503 and marks the
new audit as failed, so it never waits in `queued` forever.

## Database

```mermaid
erDiagram
    user ||--o{ session : has
    user ||--o{ account : has
    user ||--o{ audits : owns
    experiments ||--o{ audits : groups
    audits ||--o{ audit_stages : records
    audits ||--o{ captures : has
    audits ||--o| lighthouse_runs : has
    audits ||--o{ ai_runs : makes
    audits ||--o{ findings : has
    ai_runs |o--o{ findings : produces
    findings |o--o{ findings : duplicates

    user {
        text id PK
        text name
        text email UK
        boolean email_verified
        timestamp created_at
    }
    session {
        text id PK
        text user_id FK
        text token UK
        timestamp expires_at
    }
    account {
        text id PK
        text user_id FK
        text provider_id
        text password "hashed"
    }
    verification {
        text id PK
        text identifier
        text value
        timestamp expires_at
    }
    audits {
        uuid id PK
        text user_id FK
        text url
        audit_status status "queued..done, failed"
        text error
        text error_code
        int substep_done
        int substep_total
        timestamptz created_at
        timestamptz started_at
        timestamptz finished_at
        uuid experiment_id FK "null outside experiments"
        smallint rep "repetition 1..n"
    }
    experiments {
        uuid id PK
        text name UK "folder under experiments/"
        jsonb plan "targets, repetitions"
        jsonb config "git commit, AI settings"
        timestamptz created_at
    }
    audit_stages {
        uuid id PK
        uuid audit_id FK
        pipeline_stage stage "unique per audit"
        timestamptz started_at
        timestamptz finished_at
    }
    captures {
        uuid id PK
        uuid audit_id FK
        int viewport_width "unique per audit"
        int viewport_height
        text final_url
        int http_status
        int page_height
        int captured_height
        text screenshot_key
        jsonb segment_keys
        text dom_summary_key
        text axe_report_key
        int element_count
        int load_ms
        jsonb warnings
    }
    lighthouse_runs {
        uuid id PK
        uuid audit_id FK "unique"
        text report_key
        text lighthouse_version
        text form_factor
        jsonb scores
        text runtime_error
        int duration_ms
    }
    ai_runs {
        uuid id PK
        uuid audit_id FK
        text provider "google, mock"
        text model_id
        text prompt_version
        text rubric_version
        int viewport
        text heuristic_group
        jsonb request "text parts, screenshot keys, provider options"
        text effort
        float temperature "null if unsupported"
        jsonb raw_response
        int input_tokens
        int output_tokens
        jsonb usage "incl. cache tokens"
        text finish_reason
        int duration_ms
        int dropped_findings
        text error
        timestamptz created_at
    }
    findings {
        uuid id PK
        uuid audit_id FK
        uuid ai_run_id FK "null for rule findings"
        finding_source source "rule, ai"
        text category
        text heuristic
        smallint severity "1-4"
        int viewport
        text selector
        jsonb bbox
        text title
        text description
        text recommendation
        jsonb evidence
        text prompt_version
        uuid duplicate_of_id FK "primary finding of the same problem"
        smallint priority "1 high .. 3 low; primary findings only"
    }
```

Constraints worth knowing: `findings.severity` is checked to be 1–4, and
`(source = 'ai') = (ai_run_id is not null)` guarantees that every AI finding points to
the call that produced it and no rule finding does. `findings.priority` is 1–3 and never
set on a duplicate (`duplicate_of_id is null or priority is null`). `audits.experiment_id` and
`audits.rep` are both set or both null. The enums are generated from the
constants in `packages/shared`, so the database and the Zod schemas cannot drift.

## File storage

Files are stored under keys that start with the audit ID. Per captured viewport:

```
audits/<auditId>/capture/1440/full.png          full page (down to the captured height)
audits/<auditId>/capture/1440/segment-01.png    one viewport height each, top to bottom
audits/<auditId>/capture/1440/dom-summary.json  visible elements (validated by domSummarySchema)
audits/<auditId>/capture/1440/axe-report.json   axe-core violations (validated by axeReportSchema)
audits/<auditId>/lighthouse/report.json         Lighthouse scores and failing audits (lighthouseReportSchema)
```

`LocalStorage` writes them to `STORAGE_LOCAL_DIR`; keys are validated so they can never
point outside that folder.
The browser loads them from `GET /api/files/<key>`, which checks that the logged-in user
owns the audit in the key. Web and worker must share the folder.

## Rules

`apps/worker/src/rules/run-rules.ts` maps stored captures to findings:

| Rule                         | Category                           | Viewports               | Source                   |
| ---------------------------- | ---------------------------------- | ----------------------- | ------------------------ |
| axe-core, WCAG 2.1 A/AA      | axe rule ID, e.g. `color-contrast` | all                     | `axe-findings.ts`        |
| Touch targets < 44×44 px     | `touch-target-size`                | 390                     | `touch-targets.ts`       |
| More than one h1             | `multiple-h1`                      | widest                  | `headings.ts`            |
| Skipped heading level        | `skipped-heading-level`            | widest                  | `headings.ts`            |
| More than 6 font sizes       | `type-scale`                       | widest                  | `scales.ts`              |
| More than 8 spacing values   | `spacing-scale`                    | widest                  | `scales.ts`              |
| Lighthouse category below 90 | `lighthouse-<category>`            | 412 (Lighthouse mobile) | `lighthouse-findings.ts` |

Every fixture in `fixtures/` is checked by `rules/fixtures.test.ts`: the rules must
find exactly the issues in its `expected.json`, nothing more and nothing less. Issues with a
`heuristic` are planted for the AI evaluation and must not be found by the rules, so the
fixtures `order-form`, `promo-modal` and `product-list` must come out clean.

## AI evaluation

`apps/worker/src/evaluate/`:

| File                 | Role                                                                                                                                 |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `config.ts`          | Prompt version, AI viewports (1440, 390), element limit (400), output limit, call timeout                                            |
| `prompts/<version>/` | `system.md` + `rubric.json`; frozen once used (`manifest.json` hashes, `prompt.test.ts`)                                             |
| `prompt.ts`          | Loads a version; builds the "evaluate these heuristics" text for a group                                                             |
| `request.ts`         | Builds one request: intro, labeled segments, element list, then the heuristics (shared part first for caching)                       |
| `model.ts`           | `EvaluationModel`: the AI model provider interface; Google (Gemini) or mock by `AI_PROVIDER`, with provider options and call spacing |
| `mock-model.ts`      | Demo model (AI SDK `MockLanguageModelV4`), one marked demo finding per call                                                          |
| `evaluate-call.ts`   | One call: `generateText` + `Output.object`, per-finding checks, the `ai_runs` record                                                 |

The stage itself is `pipeline/evaluating-stage.ts`. A finding's `category` is
`nielsen-h1` … `nielsen-h10`; its `evidence` holds what the model saw and the
screenshot number.

## Merge and report

`apps/worker/src/merge/merge-findings.ts` (pure, unit-tested) runs in the merging stage
(`pipeline/merging-stage.ts`):

- **Duplicates:** findings with the same source, category and selector are one problem. The
  most severe one (then the widest viewport, then the first stored) is the primary
  finding; the others get `duplicate_of_id`. Page-level findings (no selector) are never
  merged, and rule and AI findings are never merged with each other. Nothing is deleted.
- **Priority** (primary findings only): severity + 1 when the check ran at more than one
  viewport and found the problem at all of them. High from 4, medium at 3, low up to 2.

| Check                      | Viewports it runs at                                    |
| -------------------------- | ------------------------------------------------------- |
| axe-core                   | every capture with an axe report (1440, 768, 390)       |
| AI heuristic group         | viewports where that group's call succeeded (1440, 390) |
| touch targets              | 390                                                     |
| headings, type and spacing | widest (1440)                                           |
| Lighthouse                 | 412 (its own mobile run)                                |

The web app (`apps/web/src/lib/report.ts`, `components/audit-report.tsx`) shows a merged
audit as one report: problems per priority and source, then entries ordered by priority
and, within a priority, by number of problems. Audits without priorities (made before the
merge stage) keep the two separate finding lists.

## Experiment

`apps/worker/src/experiment/` (`pnpm experiment <command> <name>`, see
`experiments/README.md`):

| File                | Role                                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `cli.ts`            | Commands `run`, `export`, `metrics`                                                                                    |
| `run-experiment.ts` | Checks (provider, commit, plan, running audits), serves fixtures, then per slot: insert audit, `runAudit()`            |
| `slots.ts`          | Which repetitions are still to run (rep by rep, two attempts at most); what counts as a complete run                   |
| `outcomes.ts`       | Reads audits and AI calls of an experiment and maps them to targets and repetitions                                    |
| `git.ts`            | Commit, uncommitted changes and code changes in the files that affect results                                          |
| `export.ts`         | Writes `experiment.json`, `runs.csv`, `findings.csv`, `ai-runs.csv`, raw responses, `labels.csv`, ground truth, prompt |
| `problems.ts`       | Problem keys and viewports, hints for labeling                                                                         |
| `metrics.ts`        | Pure metric functions: Jaccard, stability, rule matching, label parsing, AI precision and recall                       |
| `metrics-report.ts` | Reads the exported files and writes `metrics.json` and `metrics.md`                                                    |
| `csv.ts`            | Minimal CSV writer and reader (RFC 4180)                                                                               |
| `label-helpers.ts`  | Pure functions: one row per group of the same problem, a seeded random sample, copying labels back                     |
| `label-files.ts`    | Commands `label-groups`, `label-sample`, `apply-labels`: write the files to label and fill `labels.csv` from them      |

```mermaid
sequenceDiagram
    actor R as Researcher
    participant X as pnpm experiment run
    participant DB as PostgreSQL
    participant P as runAudit()
    participant F as experiments/{name}/

    R->>F: plan.json
    R->>X: run <name>
    X->>DB: create or check experiment (plan, commit, AI settings)
    loop rep 1..n, every target
        X->>DB: insert audit (experiment_id, rep)
        X->>P: same pipeline as the worker
        P->>DB: status, findings, ai_runs
        X->>DB: complete? (done and 6 successful AI calls)
        Note over X: stop after a failed AI call; run again to continue
    end
    R->>X: export <name>
    X->>F: CSV files, raw responses, labels.csv (once, never overwritten)
    R->>X: label-groups / label-sample <name>
    X->>F: label-groups.csv, label-sample.csv
    R->>F: labels (Google Sheets)
    R->>X: apply-labels <name>
    X->>F: labels.csv
    R->>X: metrics <name>
    X->>F: metrics.json, metrics.md
```

## Production

One Coolify Docker Compose application (`docker-compose.prod.yml`) on a shared Hetzner server;
setup and operation in `docs/deploy.md`, the reasons in `decisions.md` (2026-10-20, 2026-10-25).

```mermaid
flowchart LR
    user["Browser"]
    github["GitHub<br/>push to main"]
    site(("Audited website"))
    gemini(("Gemini API"))

    subgraph server["Hetzner server (shared with other projects)"]
        coolify["Coolify<br/>builds images, keeps variables"]
        proxy["Coolify proxy<br/>domain, HTTPS"]
        others["Other projects<br/>(own networks)"]

        subgraph stack["Squint: one Docker network"]
            migrate["migrate<br/>(one-off)"]
            web["web<br/>Next.js standalone"]
            pg[("postgres")]
            redis[("redis")]
            storage[("storage volume")]
            backups[("postgres-backups")]

            subgraph workerbox["worker container"]
                worker["worker process<br/>BullMQ, pipeline"]
                egress["egress proxy<br/>127.0.0.1"]
                chromium["Chromium<br/>headless shell"]
            end
        end
    end

    github -- "webhook (GitHub App)" --> coolify
    user -- "HTTP(S)" --> proxy --> web
    web --> pg
    web -- "enqueue" --> redis
    web -- "read only" --> storage
    migrate --> pg
    redis -- "job" --> worker
    worker --> pg
    worker -- "write" --> storage
    worker -- "AI calls" --> gemini
    worker -- "launch, CDP" --> chromium
    chromium -- "every request" --> egress
    egress -- "public addresses,<br/>ports 80/443 only" --> site
    pg -.->|"pg_dump, if switched on"| backups
```

The stack publishes no ports and is not on Coolify's shared network, so the other projects'
containers are out of reach. Inside the stack Coolify puts every service on one network (its
parser adds every network to every service), so the worker container could reach `web`; its
browser cannot, because the egress proxy refuses every private address.

| Service    | Image                                                                 | Limit           | Notes                                                         |
| ---------- | --------------------------------------------------------------------- | --------------- | ------------------------------------------------------------- |
| `migrate`  | worker image, `node --import tsx …/migrate.ts`                        | 256 MiB, 0.5    | Runs before web and worker, then exits                        |
| `web`      | `apps/web/Dockerfile` (Next.js standalone, 421 MB)                    | 384 MiB, 1 core | Storage mounted read-only                                     |
| `worker`   | `apps/worker/Dockerfile` (Node 24 + Chromium headless shell, 1.51 GB) | 2 GiB, 2 cores  | One audit at a time, `stop_grace_period: 5m`, `shm_size` 512m |
| `postgres` | `postgres:18.6-alpine`                                                | 256 MiB, 0.5    | `pg_dump` task prepared, not switched on                      |
| `redis`    | `redis:8.10.2-alpine`                                                 | 64 MiB, 0.25    | Password, `noeviction`, append-only file                      |
