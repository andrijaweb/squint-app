import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { AXE_TAGS } from "../capture/axe";
import { AXE_TEXTS, axeText } from "./texts";

describe("axe texts", () => {
  // axe has no Serbian locale, so a rule without a text here would reach the report in
  // English. Fails when an axe-core upgrade adds a rule to the tags we run.
  it("has Serbian text for every rule we run", () => {
    const missing = axe
      .getRules(AXE_TAGS)
      .map((rule) => rule.ruleId)
      .filter((id) => !(id in AXE_TEXTS));
    expect(missing).toEqual([]);
  });

  it("falls back to axe's own text for an unknown rule", () => {
    const fallback = { help: "Help", description: "Description", helpUrl: "https://example.test" };
    expect(axeText("unknown-rule", {}, fallback)).toEqual({
      title: "Help",
      description: "Description",
      recommendation: "Objašnjenje i način ispravke: https://example.test",
    });
  });
});
