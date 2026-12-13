import type { AxeReport, DomSummary, LighthouseReport, FindingDraft } from "@squint/shared";
import { axeFindings } from "./axe-findings";
import { multipleH1Findings, skippedHeadingLevelFindings } from "./headings";
import { lighthouseFindings } from "./lighthouse-findings";
import { spacingScaleFindings, typeScaleFindings } from "./scales";
import { touchTargetFindings } from "./touch-targets";

export interface RuleInput {
  summary: DomSummary;
  axeReport: AxeReport | null;
}

// All deterministic rules. Pure, so they can re-run on stored captures without a browser.
// axe-core runs at every viewport, touch targets at the phone only, headings and scales
// at the widest only (they describe the whole page), Lighthouse once per audit.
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

const SINGLE_VIEWPORT_CATEGORIES = new Set([
  "touch-target-size",
  "multiple-h1",
  "skipped-heading-level",
  "type-scale",
  "spacing-scale",
]);

// The viewports at which the rule behind a finding ran; the merge stage needs it.
export function ruleCheckedViewports(
  category: string,
  viewport: number,
  axeViewports: number[],
): number[] {
  const singleViewport =
    SINGLE_VIEWPORT_CATEGORIES.has(category) || category.startsWith("lighthouse-");
  return singleViewport ? [viewport] : axeViewports;
}
