import { describe, expect, it } from "vitest";
import {
  autoProblemKey,
  problemIdOf,
  problemViewports,
  suggestedMatches,
  type ProblemFinding,
} from "./problems";

const finding = (overrides: Partial<ProblemFinding>): ProblemFinding => ({
  id: "aaaaaaaa-0000-4000-8000-000000000001",
  source: "ai",
  category: "nielsen-h6",
  heuristic: "H6",
  selector: "#email",
  viewport: 1440,
  duplicateOfId: null,
  ...overrides,
});

describe("autoProblemKey", () => {
  it("keys rule problems by check and element", () => {
    const rule = finding({ source: "rule", category: "color-contrast", heuristic: null });
    expect(autoProblemKey(rule)).toBe("color-contrast|#email");
    expect(autoProblemKey({ ...rule, category: "type-scale", selector: null })).toBe(
      "type-scale|(page)",
    );
  });

  it("keys AI problems by heuristic and element", () => {
    expect(autoProblemKey(finding({}))).toBe("H6|#email");
  });

  it("gives every page-level AI problem its own key", () => {
    const a = finding({ selector: null });
    const b = finding({ selector: null, id: "bbbbbbbb-0000-4000-8000-000000000002" });
    expect(autoProblemKey(a)).toBe("H6|(page)|aaaaaaaa");
    expect(autoProblemKey(a)).not.toBe(autoProblemKey(b));
  });
});

describe("problemViewports", () => {
  it("collects the viewports of a primary finding and its duplicates", () => {
    const primary = finding({});
    const duplicate = finding({ id: "d", viewport: 390, duplicateOfId: primary.id });
    const other = finding({ id: "o", selector: "#name", viewport: 390 });
    const viewports = problemViewports([duplicate, primary, other]);
    expect(viewports.get(primary.id)).toEqual([1440, 390]);
    expect(viewports.get("o")).toEqual([390]);
    expect(problemIdOf(duplicate)).toBe(primary.id);
  });
});

describe("suggestedMatches", () => {
  const issues = [
    {
      id: "form-1",
      category: "nielsen-h6",
      heuristic: "H6" as const,
      selector: "#email",
      description: "",
    },
    {
      id: "form-2",
      category: "nielsen-h10",
      heuristic: "H10" as const,
      selector: null,
      description: "",
    },
    { id: "rule-1", category: "label", selector: "#email", description: "" },
  ];

  it("suggests heuristic issues at the same element, never rule issues", () => {
    expect(suggestedMatches(finding({}), issues)).toEqual(["form-1"]);
  });

  it("suggests page-level issues under the same heuristic", () => {
    expect(suggestedMatches(finding({ heuristic: "H10", selector: null }), issues)).toEqual([
      "form-2",
    ]);
    expect(suggestedMatches(finding({ heuristic: "H8", selector: null }), issues)).toEqual([]);
  });
});
