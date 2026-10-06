import { describe, expect, it } from "vitest";
import { experimentPlanSchema } from "./experiment";

const plan = {
  description: "Fixtures, five repetitions",
  reps: 5,
  fixturesPort: 4010,
  targets: [
    { id: "low-contrast", fixture: "low-contrast" },
    { id: "example", url: "Example.com" },
  ],
};

describe("experimentPlanSchema", () => {
  it("accepts fixture and URL targets and normalizes the URL", () => {
    const result = experimentPlanSchema.parse(plan);
    expect(result.targets[1]).toEqual({ id: "example", url: "https://example.com/" });
  });

  it("rejects duplicate target ids", () => {
    const targets = [...plan.targets, { id: "example", url: "https://example.org" }];
    expect(experimentPlanSchema.safeParse({ ...plan, targets }).success).toBe(false);
  });

  it("rejects two targets for the same page", () => {
    const targets = [...plan.targets, { id: "example-2", url: "https://example.com/" }];
    expect(experimentPlanSchema.safeParse({ ...plan, targets }).success).toBe(false);
  });

  it("requires a fixture port when a target is a fixture", () => {
    const withoutPort = { ...plan, fixturesPort: undefined };
    expect(experimentPlanSchema.safeParse(withoutPort).success).toBe(false);
    const urlsOnly = { ...withoutPort, targets: [{ id: "example", url: "https://example.com" }] };
    expect(experimentPlanSchema.safeParse(urlsOnly).success).toBe(true);
  });

  it("rejects a target that is both a fixture and a URL, and unknown fields", () => {
    const both = { id: "x", fixture: "x", url: "https://example.com" };
    expect(experimentPlanSchema.safeParse({ ...plan, targets: [both] }).success).toBe(false);
    expect(experimentPlanSchema.safeParse({ ...plan, repeats: 3 }).success).toBe(false);
  });
});
