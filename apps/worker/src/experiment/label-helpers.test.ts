import { describe, expect, it } from "vitest";
import {
  applyLabels,
  GROUP_COLUMNS,
  groupRows,
  labelUpdates,
  sampleRows,
  seededRandom,
} from "./label-helpers";

const row = (id: string, overrides: Record<string, string> = {}) => ({
  target: "order-form",
  rep: "1",
  finding_id: id,
  heuristic: "H6",
  viewports: "1440",
  selector: "#phone",
  suggested_match: "",
  title: `title ${id}`,
  description: `description ${id}`,
  observed: "",
  audit_link: `link ${id}`,
  cluster: "H6|#phone",
  verdict: "",
  matches: "",
  note: "",
  ...overrides,
});

const column = (name: string) => GROUP_COLUMNS.indexOf(name);

describe("groupRows", () => {
  it("makes one row per automatic key of the chosen targets, with every title", () => {
    const rows = [
      row("a", { suggested_match: "order-form-1" }),
      row("b", { rep: "2", viewports: "1440 390" }),
      row("c", { cluster: "H5|#date", selector: "#date" }),
      row("d", { target: "low-contrast" }),
    ];
    const groups = groupRows(rows, ["order-form"]);
    expect(groups).toHaveLength(2);
    const [phone] = groups;
    expect(phone?.[column("group")]).toBe("H6|#phone");
    expect(phone?.[column("problems")]).toBe(2);
    expect(phone?.[column("reps")]).toBe("1 2");
    expect(phone?.[column("viewports")]).toBe("1440 390");
    expect(phone?.[column("suggested_match")]).toBe("order-form-1");
    expect(phone?.[column("titles")]).toBe("1: title a\n2: title b");
    expect(phone?.[column("finding_ids")]).toBe("a b");
  });

  it("rejects a target without AI problems", () => {
    expect(() => groupRows([row("a")], ["promo-modal"])).toThrow("promo-modal");
  });
});

describe("sampleRows", () => {
  const rows: Record<string, string>[] = [
    ...Array.from({ length: 10 }, (_, i) => row(`a${i}`, { target: "gov-uk" })),
    ...Array.from({ length: 3 }, (_, i) => row(`b${i}`, { target: "example" })),
  ];

  it("takes n problems per target, all of a smaller target, in file order", () => {
    const sample = sampleRows(rows, 4, 42);
    expect(sample.filter((r) => r.target === "gov-uk")).toHaveLength(4);
    expect(sample.filter((r) => r.target === "example")).toHaveLength(3);
    const order = sample.map((r) => rows.indexOf(r));
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("draws the same sample for the same seed and another one for another seed", () => {
    const ids = (seed: number) => sampleRows(rows, 4, seed).map((r) => r.finding_id);
    expect(ids(42)).toEqual(ids(42));
    expect(ids(42)).not.toEqual(ids(7));
  });

  it("uses a generator that stays in [0, 1)", () => {
    const random = seededRandom(1);
    const values = Array.from({ length: 1000 }, random);
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...values)).toBeLessThan(1);
  });
});

describe("labelUpdates and applyLabels", () => {
  it("gives a group's labels to all its problems", () => {
    const updates = labelUpdates(
      [
        { group: "H6|#phone", finding_ids: "a b", verdict: "valid", matches: "order-form-1" },
        { group: "H5|#date", finding_ids: "c", verdict: "", matches: "" },
      ],
      [],
    );
    expect(updates.get("b")).toEqual({
      verdict: "valid",
      matches: "order-form-1",
      cluster: "order-form-1",
      note: "",
    });
    expect(updates.has("c")).toBe(false);
  });

  it("names the cluster: given name, else the single matched issue, else the group key", () => {
    const cluster = (group: Record<string, string>) =>
      labelUpdates([{ finding_ids: "a", verdict: "valid", ...group }], []).get("a")?.cluster;
    expect(cluster({ group: "H6|#phone", cluster: "phone", matches: "order-form-1" })).toBe(
      "phone",
    );
    expect(cluster({ group: "H6|#phone", matches: "order-form-1" })).toBe("order-form-1");
    expect(cluster({ group: "H6|#phone", matches: "order-form-1 order-form-2" })).toBe("H6|#phone");
    expect(cluster({ group: "H3|h1" })).toBe("H3|h1");
  });

  it("takes verdict and note from a sample and writes them into labels.csv rows", () => {
    const updates = labelUpdates([], [{ finding_id: "b", verdict: "invalid", note: "wrong" }]);
    const rows = applyLabels([row("a"), row("b")], updates);
    expect(rows[0]?.verdict).toBe("");
    expect(rows[1]).toMatchObject({ verdict: "invalid", note: "wrong", cluster: "H6|#phone" });
  });

  it("rejects a finding labeled twice or unknown to labels.csv", () => {
    expect(() =>
      labelUpdates(
        [{ group: "g", finding_ids: "a", verdict: "valid" }],
        [{ finding_id: "a", verdict: "invalid" }],
      ),
    ).toThrow("labeled twice");
    expect(() => applyLabels([row("a")], new Map([["z", { verdict: "valid" }]]))).toThrow(
      "Unknown finding ids: z",
    );
  });
});
