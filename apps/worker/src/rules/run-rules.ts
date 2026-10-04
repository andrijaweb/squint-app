import type { AxeReport, DomSummary, LighthouseReport, FindingDraft } from "@squint/shared";
import { axeFindings } from "./axe-findings";
import { multipleH1Findings, skippedHeadingLevelFindings } from "./headings";
import { lighthouseFindings } from "./lighthouse-findings";
import { spacingScaleFindings, typeScaleFindings } from "./scales";
import { touchTargetFindings } from "./touch-targets";

/** What the rules read for one captured viewport. */
export interface RuleInput {
  summary: DomSummary;
  /** Null for captures made before axe was part of the capture. */
  axeReport: AxeReport | null;
}

/**
 * All deterministic rules. Pure: the same captures always give the same findings, so the
 * rules can be re-run on stored captures without a browser.
 *
 * - axe-core: every viewport (layouts differ, so violations can too)
 * - touch targets: the phone viewport only, as the rule is defined there
 * - headings, type scale, spacing: the widest viewport only; they describe the page's
 *   structure and style, which would otherwise be reported three times
 * - Lighthouse: once per audit, from its own (mobile) run
 */
export function runRules(
  inputs: RuleInput[],
  lighthouse: LighthouseReport | null = null,
): FindingDraft[] {
  const findings: FindingDraft[] = [];

  for (const { summary, axeReport } of inputs) {
    if (axeReport) findings.push(...axeFindings(axeReport, summary.viewport.width));
    if (summary.viewport.mobile) findings.push(...touchTargetFindings(summary));
  }

  const widest = inputs
    .map((input) => input.summary)
    .sort((a, b) => b.viewport.width - a.viewport.width)[0];
  if (widest) {
    findings.push(
      ...multipleH1Findings(widest),
      ...skippedHeadingLevelFindings(widest),
      ...typeScaleFindings(widest),
      ...spacingScaleFindings(widest),
    );
  }

  if (lighthouse) findings.push(...lighthouseFindings(lighthouse));

  return findings;
}
