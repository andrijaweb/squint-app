import type { DomElement, DomSummary, FindingDraft } from "@squint/shared";
import { MIN_TOUCH_TARGET_PX, WCAG_AA_TARGET_PX } from "./config";
import { ruleTexts } from "./texts";

const INTERACTIVE_TAGS = new Set(["a", "button", "input", "select", "textarea", "summary"]);
const INTERACTIVE_ROLES = new Set([
  "button",
  "link",
  "checkbox",
  "radio",
  "switch",
  "tab",
  "menuitem",
  "combobox",
  "textbox",
  "slider",
]);

const isInteractive = (element: DomElement) =>
  (INTERACTIVE_TAGS.has(element.tag) && element.role !== null) ||
  (element.role !== null && INTERACTIVE_ROLES.has(element.role));

/**
 * Interactive elements smaller than 44×44 CSS px. Meant for the phone viewport. Links and
 * controls inside running text are skipped: WCAG exempts inline targets.
 */
export function touchTargetFindings(summary: DomSummary): FindingDraft[] {
  return summary.elements
    .filter((element) => isInteractive(element) && !element.inlineInText)
    .filter(({ bbox }) => bbox.width < MIN_TOUCH_TARGET_PX || bbox.height < MIN_TOUCH_TARGET_PX)
    .map((element) => {
      const { width, height } = element.bbox;
      const failsAA = width < WCAG_AA_TARGET_PX || height < WCAG_AA_TARGET_PX;
      return {
        category: "touch-target-size",
        heuristic: null,
        severity: failsAA ? 3 : 2,
        viewport: summary.viewport.width,
        selector: element.selector,
        bbox: element.bbox,
        ...ruleTexts.touchTarget(element.text, width, height, MIN_TOUCH_TARGET_PX),
        evidence: {
          width,
          height,
          minimum: MIN_TOUCH_TARGET_PX,
          wcag: failsAA ? ["2.5.8", "2.5.5"] : ["2.5.5"],
        },
      };
    });
}
