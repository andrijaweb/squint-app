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
