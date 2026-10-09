import { describe, expect, it } from "vitest";
import { isCompleteRun, MAX_ATTEMPTS_PER_SLOT, planSlots, stopReason } from "./slots";

describe("planSlots", () => {
  it("runs repetition by repetition", () => {
    const plan = planSlots(["a", "b"], 2, []);
    expect(plan.pending).toEqual([
      { targetId: "a", rep: 1 },
      { targetId: "b", rep: 1 },
      { targetId: "a", rep: 2 },
      { targetId: "b", rep: 2 },
    ]);
    expect(plan.completed).toBe(0);
  });

  it("skips complete slots and retries incomplete ones", () => {
    const plan = planSlots(["a", "b"], 1, [
      { targetId: "a", rep: 1, complete: true },
      { targetId: "b", rep: 1, complete: false },
    ]);
    expect(plan.completed).toBe(1);
    expect(plan.pending).toEqual([{ targetId: "b", rep: 1 }]);
  });

  it("counts a slot as complete when a retry succeeded", () => {
    const plan = planSlots(["a"], 1, [
      { targetId: "a", rep: 1, complete: false },
      { targetId: "a", rep: 1, complete: true },
    ]);
    expect(plan).toEqual({ pending: [], givenUp: [], completed: 1 });
  });

  it("gives up on a slot after the last allowed attempt", () => {
    const failed = Array.from({ length: MAX_ATTEMPTS_PER_SLOT }, () => ({
      targetId: "a",
      rep: 2,
      complete: false,
    }));
    const plan = planSlots(["a"], 2, [{ targetId: "a", rep: 1, complete: true }, ...failed]);
    expect(plan).toEqual({ pending: [], givenUp: [{ targetId: "a", rep: 2 }], completed: 1 });
  });
});

describe("isCompleteRun", () => {
  it("requires a finished audit with every AI call successful", () => {
    expect(isCompleteRun({ status: "done", aiCallsOk: 6, aiCallsFailed: 0 }, 6)).toBe(true);
    expect(isCompleteRun({ status: "done", aiCallsOk: 5, aiCallsFailed: 1 }, 6)).toBe(false);
    expect(isCompleteRun({ status: "done", aiCallsOk: 3, aiCallsFailed: 0 }, 6)).toBe(false);
    expect(isCompleteRun({ status: "failed", aiCallsOk: 0, aiCallsFailed: 0 }, 6)).toBe(false);
  });
});

describe("stopReason", () => {
  const ok = {
    status: "done" as const,
    aiCallsOk: 6,
    aiCallsFailed: 0,
    auditError: null,
    firstAiError: null,
  };

  it("goes on after a complete audit", () => {
    expect(stopReason(ok)).toBeNull();
  });

  it("stops after a failed AI call", () => {
    expect(
      stopReason({ ...ok, aiCallsOk: 5, aiCallsFailed: 1, firstAiError: "quota exceeded" }),
    ).toBe("an AI call failed: quota exceeded");
  });

  it("stops after a failed audit, e.g. when the browser cannot start", () => {
    const failed = {
      ...ok,
      status: "failed" as const,
      aiCallsOk: 0,
      auditError: "internal: browserType.launch",
    };
    expect(stopReason(failed)).toBe("the audit failed: internal: browserType.launch");
  });
});
