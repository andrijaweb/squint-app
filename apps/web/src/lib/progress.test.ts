import { describe, expect, it } from "vitest";
import { formatElapsed, stepStates, stepDurations } from "./progress";

const states = (...args: Parameters<typeof stepStates>) =>
  stepStates(...args).map(({ step, state }) => `${step}:${state}`);

describe("stepStates", () => {
  it("shows every step, with only the queue active while waiting", () => {
    expect(states("queued", [])).toEqual([
      "queued:current",
      "capturing:pending",
      "checking:pending",
      "evaluating:pending",
      "merging:pending",
    ]);
  });

  it("marks earlier stages done and the current one active", () => {
    expect(states("evaluating", [])).toEqual([
      "queued:done",
      "capturing:done",
      "checking:done",
      "evaluating:current",
      "merging:pending",
    ]);
  });

  it("marks everything done when the audit is done", () => {
    expect(states("done", []).every((s) => s.endsWith(":done"))).toBe(true);
  });

  it("marks the last entered stage as failed", () => {
    expect(states("failed", [{ stage: "capturing" }, { stage: "checking" }])).toEqual([
      "queued:done",
      "capturing:done",
      "checking:failed",
      "evaluating:pending",
      "merging:pending",
    ]);
  });

  it("marks the queue step as failed when no stage was entered", () => {
    expect(states("failed", [])[0]).toBe("queued:failed");
  });
});

describe("formatElapsed", () => {
  it("formats minutes and seconds", () => {
    expect(formatElapsed(0)).toBe("0:00");
    expect(formatElapsed(5_400)).toBe("0:05");
    expect(formatElapsed(83_000)).toBe("1:23");
  });

  it("adds hours from one hour up", () => {
    expect(formatElapsed(3_723_000)).toBe("1:02:03");
  });
});

describe("stepDurations", () => {
  const createdAt = "2026-10-07T10:00:00.000Z";

  it("measures the queue wait and every finished stage", () => {
    const durations = stepDurations(
      createdAt,
      [
        {
          stage: "capturing",
          startedAt: "2026-10-07T10:00:01.000Z",
          finishedAt: "2026-10-07T10:00:18.000Z",
        },
        {
          stage: "checking",
          startedAt: "2026-10-07T10:00:18.000Z",
          finishedAt: "2026-10-07T10:00:18.400Z",
        },
        { stage: "evaluating", startedAt: "2026-10-07T10:00:18.400Z", finishedAt: null },
      ],
      null,
    );
    expect(durations).toEqual({
      queued: 1000,
      capturing: 17000,
      checking: 400,
      evaluating: null,
      merging: null,
    });
  });

  it("lets a failed stage last until the audit ended", () => {
    const durations = stepDurations(
      createdAt,
      [{ stage: "capturing", startedAt: "2026-10-07T10:00:01.000Z", finishedAt: null }],
      "2026-10-07T10:01:09.000Z",
    );
    expect(durations.capturing).toBe(68000);
  });

  it("knows nothing while the audit waits in the queue", () => {
    expect(stepDurations(createdAt, [], null).queued).toBeNull();
  });
});
