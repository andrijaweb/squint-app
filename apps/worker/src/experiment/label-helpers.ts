// Helpers that make manual labeling feasible for one person (docs/decisions.md, "Labeling
// scope"): one row per group of the same problem for the fixtures, a random sample for the
// public pages, and a step that copies the filled-in values back into labels.csv. Pure
// functions over CSV records; reading and writing files is in label-files.ts.

import type { CsvValue } from "./csv";

type LabelRow = Record<string, string>;

/** The columns of labels.csv that the helpers fill in. */
type LabelValues = Partial<Record<"verdict" | "matches" | "cluster" | "note", string>>;

const unique = (values: string[]) => [...new Set(values.filter((v) => v !== ""))];
const words = (value: string | undefined) => (value ?? "").split(/\s+/).filter((w) => w !== "");

export const GROUP_COLUMNS = [
  "target",
  "group",
  "problems",
  "reps",
  "heuristics",
  "selector",
  "viewports",
  "suggested_match",
  "titles",
  "description",
  "observed",
  "audit_link",
  "verdict",
  "matches",
  "cluster",
  "note",
  "finding_ids",
];

/**
 * One row per group of AI problems of the given targets that share the automatic key
 * (heuristic + element) in labels.csv, i.e. usually the same problem in several
 * repetitions. Every title of the group is shown, so a group that mixes different problems
 * can be noticed. A verdict given to a group applies to all its problems.
 */
export function groupRows(rows: readonly LabelRow[], targets: readonly string[]): CsvValue[][] {
  const result: CsvValue[][] = [];
  for (const target of targets) {
    const groups = new Map<string, LabelRow[]>();
    for (const row of rows.filter((r) => r.target === target)) {
      const key = row.cluster ?? "";
      groups.set(key, [...(groups.get(key) ?? []), row]);
    }
    if (groups.size === 0) throw new Error(`labels.csv has no AI problems of target "${target}"`);
    for (const [key, members] of groups) {
      const first = members[0]!;
      const viewports = unique(members.flatMap((m) => words(m.viewports)))
        .map(Number)
        .sort((a, b) => b - a);
      result.push([
        target,
        key,
        members.length,
        unique(members.map((m) => m.rep ?? "")).join(" "),
        unique(members.map((m) => m.heuristic ?? "")).join(" "),
        first.selector || "(page)",
        viewports.join(" "),
        unique(members.flatMap((m) => words(m.suggested_match))).join(" "),
        members.map((m) => `${m.rep}: ${m.title}`).join("\n"),
        first.description,
        first.observed,
        first.audit_link,
        null,
        null,
        null,
        null,
        members.map((m) => m.finding_id).join(" "),
      ]);
    }
  }
  return result;
}

export const SAMPLE_COLUMNS = [
  "target",
  "rep",
  "heuristic",
  "severity",
  "viewports",
  "selector",
  "title",
  "description",
  "recommendation",
  "observed",
  "audit_link",
  "verdict",
  "note",
  "finding_id",
];

/** A small seeded random number generator (mulberry32), so a sample can be drawn again. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

/**
 * A random sample of `perTarget` AI problems from every target (all of them where a target
 * has fewer), in labels.csv order. The same rows and seed always give the same sample.
 */
export function sampleRows(rows: readonly LabelRow[], perTarget: number, seed: number): LabelRow[] {
  const random = seededRandom(seed);
  const targets = unique(rows.map((r) => r.target ?? ""));
  const chosen = new Set<LabelRow>();
  for (const target of targets) {
    const pool = rows.filter((r) => r.target === target);
    // Fisher–Yates shuffle, then the first perTarget rows.
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      [pool[i], pool[j]] = [pool[j]!, pool[i]!];
    }
    for (const row of pool.slice(0, perTarget)) chosen.add(row);
  }
  return rows.filter((row) => chosen.has(row));
}

/** The label values a filled-in group or sample file gives each finding. */
export function labelUpdates(
  groupRecords: readonly LabelRow[],
  sampleRecords: readonly LabelRow[],
): Map<string, LabelValues> {
  const updates = new Map<string, LabelValues>();
  const set = (id: string, values: LabelValues) => {
    if (updates.has(id)) throw new Error(`Finding ${id} is labeled twice`);
    updates.set(id, values);
  };
  for (const group of groupRecords) {
    if (!group.verdict && !group.matches && !group.cluster && !group.note) continue;
    const matches = words(group.matches);
    for (const id of words(group.finding_ids)) {
      set(id, {
        verdict: group.verdict ?? "",
        matches: matches.join(" "),
        // Without a cluster name, groups that describe the same single planted issue are the
        // same problem, so that issue names the cluster; otherwise the automatic key stays.
        cluster: group.cluster || (matches.length === 1 ? matches[0] : group.group) || "",
        note: group.note ?? "",
      });
    }
  }
  for (const row of sampleRecords) {
    if (!row.verdict && !row.note) continue;
    set(row.finding_id ?? "", { verdict: row.verdict ?? "", note: row.note ?? "" });
  }
  return updates;
}

/** labels.csv rows with the updates written into them; every update must find its row. */
export function applyLabels(
  rows: readonly LabelRow[],
  updates: ReadonlyMap<string, LabelValues>,
): LabelRow[] {
  const known = new Set(rows.map((r) => r.finding_id));
  const unknown = [...updates.keys()].filter((id) => !known.has(id));
  if (unknown.length > 0) throw new Error(`Unknown finding ids: ${unknown.join(", ")}`);
  return rows.map((row) => {
    const updated: LabelRow = { ...row };
    for (const [field, value] of Object.entries(updates.get(row.finding_id ?? "") ?? {})) {
      if (value !== undefined) updated[field] = value;
    }
    return updated;
  });
}
