import type { AxeReport, DomElement, DomSummary, LighthouseReport, Viewport } from "@squint/shared";

// Small builders for rule tests: only the fields a test cares about need to be given.

export const DESKTOP: Viewport = { width: 1440, height: 900, mobile: false };
export const PHONE: Viewport = { width: 390, height: 844, mobile: true };

let counter = 0;

export function element(overrides: Partial<DomElement> = {}): DomElement {
  counter += 1;
  return {
    selector: `#e${counter}`,
    tag: "p",
    role: null,
    text: "Text",
    bbox: { x: 0, y: counter * 50, width: 200, height: 24 },
    fontSize: 16,
    lineHeight: 24,
    color: "#000000",
    backgroundColor: "#ffffff",
    headingLevel: null,
    inlineInText: false,
    ...overrides,
  };
}

export const heading = (level: number, overrides: Partial<DomElement> = {}) =>
  element({ tag: `h${level}`, role: "heading", headingLevel: level, ...overrides });

export const button = (width: number, height: number, overrides: Partial<DomElement> = {}) =>
  element({ tag: "button", role: "button", bbox: { x: 0, y: 0, width, height }, ...overrides });

export function summary(
  elements: DomElement[],
  viewport: Viewport = DESKTOP,
  spacing: DomSummary["spacing"] = [],
): DomSummary {
  return {
    url: "https://example.com/",
    viewport,
    pageHeight: 2000,
    pageWidth: viewport.width,
    elements,
    truncated: false,
    cookieBannerDetected: false,
    spacing,
  };
}

export function axeReport(violations: AxeReport["violations"]): AxeReport {
  return {
    engine: { name: "axe-core", version: "4.13.0" },
    url: "https://example.com/",
    tags: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
    violations,
    incompleteCount: 0,
  };
}

export function lighthouseReport(
  categories: LighthouseReport["categories"],
  runtimeError: LighthouseReport["runtimeError"] = null,
): LighthouseReport {
  return {
    lighthouseVersion: "13.5.0",
    formFactor: "mobile",
    screenWidth: 412,
    finalUrl: "https://example.com/",
    fetchTime: "2026-10-03T12:00:00.000Z",
    runtimeError,
    runWarnings: [],
    categories,
  };
}
