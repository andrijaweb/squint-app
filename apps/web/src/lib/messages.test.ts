import { describe, expect, it } from "vitest";
import { messages } from "./messages";

describe("Serbian plural forms", () => {
  it.each([
    [1, "1 element"],
    [2, "2 elementa"],
    [4, "4 elementa"],
    [5, "5 elemenata"],
    [11, "11 elemenata"],
    [12, "12 elemenata"],
    [21, "21 element"],
    [22, "22 elementa"],
    [111, "111 elemenata"],
  ])("%i", (count, text) => {
    expect(messages.findings.elements(count)).toBe(text);
  });
});

describe("captured widths in a sentence", () => {
  it.each([
    [[1440, 768, 390], "1440, 768 i 390 px"],
    [[1440, 390], "1440 i 390 px"],
    [[390], "390 px"],
  ])("%j", (widths, text) => {
    expect(messages.authPanel.captureWidths(widths)).toBe(text);
  });
});
