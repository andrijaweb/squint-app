import { findingDraftSchema } from "@squint/shared";
import { describe, expect, it } from "vitest";
import { lighthouseFindings } from "./lighthouse-findings";
import { lighthouseReport } from "./test-helpers";

const audit = (id: string, score: number, displayValue: string | null = null) => ({
  id,
  title: `Title of ${id}`,
  score,
  weight: 10,
  displayValue,
});

describe("lighthouseFindings", () => {
  it("reports categories below 90, more severely below 50, naming the weakest audits", () => {
    const findings = lighthouseFindings(
      lighthouseReport([
        {
          id: "performance",
          title: "Performanse",
          score: 0.42,
          failingAudits: [
            audit("largest-contentful-paint", 0.1, "6,2 s"),
            audit("total-blocking-time", 0.3, "900 ms"),
            audit("speed-index", 0.5, "5 s"),
            audit("cumulative-layout-shift", 0.8, "0,2"),
          ],
        },
        { id: "seo", title: "SEO", score: 0.8, failingAudits: [audit("meta-description", 0)] },
        { id: "accessibility", title: "Pristupačnost", score: 0.9, failingAudits: [] },
        { id: "best-practices", title: "Dobre prakse", score: null, failingAudits: [] },
      ]),
    );

    expect(findings.map((f) => [f.category, f.severity])).toEqual([
      ["lighthouse-performance", 3],
      ["lighthouse-seo", 2],
    ]);
    const [performance] = findings;
    expect(performance).toMatchObject({ viewport: 412, selector: null, bbox: null });
    expect(performance?.title).toBe("Lighthouse: Performanse 42/100");
    // Only the three weakest audits are named; all of them stay in the evidence.
    expect(performance?.description).toContain("Title of largest-contentful-paint (6,2 s)");
    expect(performance?.description).not.toContain("cumulative-layout-shift");
    expect(performance?.evidence.failingAudits).toHaveLength(4);
    for (const finding of findings) expect(findingDraftSchema.parse(finding)).toBeTruthy();
  });

  it("gives no findings when Lighthouse could not audit the page", () => {
    const report = lighthouseReport([], { code: "NO_FCP", message: "No content was painted." });
    expect(lighthouseFindings(report)).toEqual([]);
  });
});
