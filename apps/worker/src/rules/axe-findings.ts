import type { AxeReport, FindingDraft, Severity } from "@squint/shared";
import { axeText } from "./texts";

// axe impacts map one to one onto our severity scale.
const SEVERITY: Record<string, Severity> = { minor: 1, moderate: 2, serious: 3, critical: 4 };

// One finding per element; the axe rule ID is the category.
export function axeFindings(report: AxeReport, viewport: number): FindingDraft[] {
  return report.violations.flatMap((violation) =>
    violation.nodes.map((node) => ({
      category: violation.id,
      heuristic: null,
      severity: SEVERITY[violation.impact ?? "moderate"] ?? 2,
      viewport,
      selector: node.selector,
      bbox: node.bbox,
      ...axeText(violation.id, node.data, violation),
      evidence: {
        ...node.data,
        engine: `${report.engine.name} ${report.engine.version}`,
        impact: violation.impact,
        wcag: violation.tags.filter((tag) => /^wcag\d/.test(tag)),
        html: node.html,
        failureSummary: node.failureSummary,
        helpUrl: violation.helpUrl,
      },
    })),
  );
}
