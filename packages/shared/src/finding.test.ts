import { describe, expect, it } from "vitest";
import { findingSchema } from "./finding";

const base = {
  id: "0b6f1c2e-5a4d-4c3b-9e8f-1a2b3c4d5e6f",
  auditId: "1c7a2d3f-6b5e-4d4c-8f9a-2b3c4d5e6f70",
  category: "color-contrast",
  heuristic: null,
  severity: 3,
  viewport: 1440,
  selector: "#pricing-note",
  bbox: { x: 0, y: 100, width: 300, height: 20 },
  title: "Low text contrast",
  description: "Text contrast is 2.3:1.",
  recommendation: "Darken the text color.",
  evidence: { ratio: 2.32 },
  duplicateOfId: null,
  priority: null,
};

describe("findingSchema", () => {
  it("accepts a rule finding without aiRunId", () => {
    const result = findingSchema.safeParse({
      ...base,
      source: "rule",
      aiRunId: null,
      promptVersion: null,
    });
    expect(result.success).toBe(true);
  });

  it("requires aiRunId and promptVersion on AI findings", () => {
    const result = findingSchema.safeParse({
      ...base,
      source: "ai",
      aiRunId: null,
      promptVersion: null,
    });
    expect(result.success).toBe(false);
  });

  it("rejects severity outside 1–4", () => {
    const result = findingSchema.safeParse({
      ...base,
      source: "rule",
      aiRunId: null,
      promptVersion: null,
      severity: 5,
    });
    expect(result.success).toBe(false);
  });

  it("rejects a priority on a duplicate", () => {
    const result = findingSchema.safeParse({
      ...base,
      source: "rule",
      aiRunId: null,
      promptVersion: null,
      duplicateOfId: "2d8b3e4a-7c6f-4e5d-9a0b-3c4d5e6f7081",
      priority: 1,
    });
    expect(result.success).toBe(false);
  });
});
