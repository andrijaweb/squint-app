# Experiments

One folder per experiment, named `<date>-<name>` (e.g. `2026-10-08-fixtures`). Raw results
are never overwritten: a changed plan or new settings means a new folder. The metric
definitions are in `docs/decisions.md` ("Experiment metrics").

## Folder contents

| File                  | Written by          | Contents                                                                                         |
| --------------------- | ------------------- | ------------------------------------------------------------------------------------------------ |
| `plan.json`           | hand, before `run`  | Description, repetitions, fixture port, targets (fixtures or public URLs)                        |
| `experiment.json`     | `export`            | Experiment ID, plan, git commit and AI settings, completed and given-up runs                     |
| `runs.csv`            | `export`            | One row per audit: status, complete or not, stage durations, Lighthouse scores, capture warnings |
| `findings.csv`        | `export`            | Every finding (duplicates included) with its problem key                                         |
| `ai-runs.csv`         | `export`            | Every AI call: tokens, duration, errors, hash of its input                                       |
| `ai-responses.jsonl`  | `export`            | Raw model responses, one JSON object per line                                                    |
| `labels.csv`          | `export`, then hand | AI problems to label (see below)                                                                 |
| `expected/`           | `export`            | Ground truth (`expected.json`) of every fixture target                                           |
| `prompt/`             | `export`            | The prompt versions used, with the manifest of hashes                                            |
| `metrics.json`, `.md` | `metrics`           | Derived; recomputed whenever labels change                                                       |
| `README.md`           | hand                | Setup, what was run when, results and observations                                               |

Every row carries the experiment name, target, repetition and audit ID; AI rows also the
`ai_run_id`, so each number can be traced to the stored call in the database.

## Running an experiment

1. `docker compose up -d` and `pnpm db:migrate`.
2. Register the account that will own the audits in the web app and set
   `EXPERIMENT_OWNER_EMAIL` in `.env` or `.env.experiment`.
3. Create `.env.experiment` (git-ignored) with the settings that differ from your dev setup:

   ```bash
   AI_PROVIDER=google
   # GOOGLE_GENERATIVE_AI_API_KEY=...  (if it is not in .env)
   ```

   `pnpm experiment` reads `.env` and then `.env.experiment`, so these values win only
   there; web and worker keep `AI_PROVIDER=mock`.

4. Write `experiments/<date>-<name>/plan.json`:

   ```json
   {
     "description": "Fixtures, 5 repetitions",
     "reps": 5,
     "fixturesPort": 4010,
     "targets": [
       { "id": "low-contrast", "fixture": "low-contrast" },
       { "id": "fimek", "url": "https://www.fimek.edu.rs/" }
     ]
   }
   ```

5. Commit your code. The runner refuses uncommitted changes in files that affect results
   (everything except `experiments/`, `docs/`, `apps/web/` and top-level Markdown files).
6. `pnpm experiment run <name>`. It runs repetition 1 of every target, then repetition 2,
   and so on, in this process (no queue). It does not start while another audit is
   running. Ctrl+C stops after the current audit.
7. When an AI call fails (usually the daily quota) or an audit fails, the run stops. Run the
   same command again later; it continues with what is missing. The free-tier quota resets at midnight
   Pacific time, 09:00 in Belgrade.
8. `pnpm experiment export <name>` once every run is done.
9. Label `labels.csv` (below), then `pnpm experiment metrics <name>`.
10. Write the folder's `README.md`: setup, dates, anything unusual, results.

**Dry run:** a name starting with `dry-` uses the demo model (`AI_PROVIDER=mock`, no API
calls) and lives in `.data/experiments/<name>/`, outside git, so it can never be mistaken for
results.

## Labeling AI findings

One row of `labels.csv` is one AI problem (a finding after merging) of a complete run.
Rows are sorted by target and automatic key, so the same problem from different
repetitions tends to be on adjacent rows.

Labeling every row is usually too much (E1 and E2 have 474), so two smaller files are
labeled instead and copied into `labels.csv` (see `docs/decisions.md`, "Labeling scope"):

```bash
# fixtures: one row per group of the same problem, for the chosen targets
pnpm experiment label-groups 2026-10-07-fixtures order-form,promo-modal,product-list
# public pages: a random sample of 6 problems per page, seed 20261014
pnpm experiment label-sample 2026-10-09-pages 6 20261014
# after labeling (the files saved over the generated ones):
pnpm experiment apply-labels <name>
pnpm experiment metrics <name>
```

In `label-groups.csv` fill `verdict`, `matches` and, to join groups that are the same problem,
`cluster` (empty keeps the group's own key). In `label-sample.csv` fill `verdict` (and
`note`). The columns are the same as in `labels.csv`, described below.

**Google Sheets:** File → Import → Upload `labels.csv` → "Replace spreadsheet", separator
"Comma", and **untick "Convert text to numbers, dates, and formulas"** (otherwise text that
starts with `=` or `+` changes). After labeling: File → Download → Comma-separated values,
and save it over `labels.csv`. Columns may be reordered or hidden; they are read by name.

Open `audit_link` (logged in as the experiment account) to see the screenshots and the
element. Fill in:

- **`verdict`**
  - `valid`: the problem exists on the page as described, at that element or area, and is a
    usability problem under the named heuristic;
  - `invalid`: it is not on the page, is about the wrong element, contradicts what the
    screenshots show, or is not a usability problem;
  - `unsure`: cannot be decided from this page alone. Reported separately and left out of
    precision.
  - "The current page is not marked in the navigation" is `valid` only when the menu links
    lead to other pages; when they only scroll to sections of the same page it is `invalid`.
    The model does not see where links lead, so check it. Links in the fixtures are
    placeholders (`href="#"`) and stand for separate pages.
- **`matches`** (fixtures only): the id(s) of planted issues in `expected/<target>.json`
  that the problem describes, separated by spaces. `suggested_match` is only a hint (same
  element). A problem with a match must be `valid`.
- **`cluster`**: the same problem gets the same name in every repetition, e.g.
  `search-placeholder-only`. It starts as the automatic key (heuristic + element); change
  it where the model described the same problem at another element or under another
  heuristic, and give page-level problems (key ending in an ID) a shared name.
- **`note`**: anything worth remembering for the thesis.

The metrics check the file and report every error with its row number. Problems without a
verdict are counted as not labeled yet.
