import { describe, expect, it } from "vitest";
import { canTransition, isFinalStatus } from "./audit-status";

describe("canTransition", () => {
  it("allows each step of the happy path", () => {
    expect(canTransition("queued", "capturing")).toBe(true);
    expect(canTransition("capturing", "checking")).toBe(true);
    expect(canTransition("checking", "evaluating")).toBe(true);
    expect(canTransition("evaluating", "merging")).toBe(true);
    expect(canTransition("merging", "done")).toBe(true);
  });

  it("rejects skipping or going back", () => {
    expect(canTransition("queued", "checking")).toBe(false);
    expect(canTransition("queued", "done")).toBe(false);
    expect(canTransition("evaluating", "capturing")).toBe(false);
    expect(canTransition("capturing", "capturing")).toBe(false);
  });

  it("allows failing from any unfinished status", () => {
    expect(canTransition("queued", "failed")).toBe(true);
    expect(canTransition("evaluating", "failed")).toBe(true);
    expect(canTransition("merging", "failed")).toBe(true);
  });

  it("treats done and failed as final", () => {
    expect(canTransition("done", "failed")).toBe(false);
    expect(canTransition("failed", "queued")).toBe(false);
    expect(isFinalStatus("done")).toBe(true);
    expect(isFinalStatus("failed")).toBe(true);
    expect(isFinalStatus("merging")).toBe(false);
  });
});
