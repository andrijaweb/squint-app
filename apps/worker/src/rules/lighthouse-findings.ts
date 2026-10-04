import { LIGHTHOUSE_PASSING_SCORE, type LighthouseReport, type FindingDraft } from "@squint/shared";
import { LIGHTHOUSE_LOW_SCORE, MAX_LISTED_AUDITS } from "./config";
import { ruleTexts } from "./texts";

/**
 * One page-level finding per Lighthouse category that scored below 90 (Lighthouse's
 * "passing" threshold). Below 50 (Lighthouse's red) it is more severe. The weighted audits
 * that lowered the score are listed, in Lighthouse's own words.
 */
export function lighthouseFindings(report: LighthouseReport): FindingDraft[] {
  if (report.runtimeError) return [];

  return report.categories.flatMap((category) => {
    if (category.score === null || category.score >= LIGHTHOUSE_PASSING_SCORE) return [];
    const score = Math.round(category.score * 100);
    const audits = category.failingAudits.slice(0, MAX_LISTED_AUDITS);
    return [
      {
        category: `lighthouse-${category.id}`,
        heuristic: null,
        severity: category.score < LIGHTHOUSE_LOW_SCORE ? 3 : 2,
        viewport: report.screenWidth,
        selector: null,
        bbox: null,
        ...ruleTexts.lighthouse(
          category.id,
          score,
          audits.map((a) => (a.displayValue ? `${a.title} (${a.displayValue})` : a.title)),
        ),
        evidence: {
          score,
          lighthouseVersion: report.lighthouseVersion,
          formFactor: report.formFactor,
          failingAudits: category.failingAudits,
        },
      },
    ];
  });
}
