import { z } from "zod";
import { bboxSchema } from "./finding";
import { lighthouseRunSchema } from "./lighthouse-report";

export const viewportSchema = z.object({
  width: z.int().positive(),
  height: z.int().positive(),
  /** Mobile emulation: touch events and meta viewport handling, as on a phone. */
  mobile: z.boolean(),
});
export type Viewport = z.infer<typeof viewportSchema>;

/**
 * Every page is captured at these viewports (CSS pixels). Changing them changes all
 * results, so it is a recorded decision (docs/decisions.md), not a setting.
 */
export const VIEWPORTS: readonly Viewport[] = [
  { width: 1440, height: 900, mobile: false },
  { width: 768, height: 1024, mobile: false },
  { width: 390, height: 844, mobile: true },
];

/** One visible element of the page, as the rules and the AI model see it. */
export const domElementSchema = z.object({
  /** CSS selector that matches exactly this element on the captured page. */
  selector: z.string(),
  tag: z.string(),
  /** Explicit `role` attribute, or the implicit role of common tags (link, button, …). */
  role: z.string().nullable(),
  /** Own text, alt text or label, whitespace-collapsed and shortened. */
  text: z.string(),
  /** Position on the full page in CSS pixels. */
  bbox: bboxSchema,
  fontSize: z.number(),
  /** Line height in pixels; null when the computed value is `normal`. */
  lineHeight: z.number().nullable(),
  /** Text color as hex (#rrggbb, or #rrggbbaa when not opaque). */
  color: z.string(),
  /** Background behind the element: nearest backgrounds composited over white. Ignores images. */
  backgroundColor: z.string(),
  /** 1–6 for h1–h6 or role="heading" with aria-level; null for other elements. */
  headingLevel: z.int().min(1).max(6).nullable().default(null),
  /**
   * True for a link or control inside a run of text (its parent has its own text). WCAG
   * exempts such inline targets from target-size requirements.
   */
  inlineInText: z.boolean().default(false),
});
export type DomElement = z.infer<typeof domElementSchema>;

export const domSummarySchema = z.object({
  url: z.string(),
  viewport: viewportSchema,
  /** Full scroll height of the page in CSS pixels. */
  pageHeight: z.int(),
  /** Full scroll width; larger than the viewport means horizontal scrolling. */
  pageWidth: z.int(),
  elements: z.array(domElementSchema),
  /** True when the page had more visible elements than the summary keeps. */
  truncated: z.boolean(),
  cookieBannerDetected: z.boolean(),
  /**
   * How often each spacing value (px) is used by visible elements: vertical margins, all
   * paddings and flex/grid gaps. Horizontal margins are left out because `margin: auto`
   * centering produces arbitrary values.
   */
  spacing: z.array(z.object({ value: z.number(), count: z.int().positive() })).default([]),
});
export type DomSummary = z.infer<typeof domSummarySchema>;

/** Problems noticed while capturing; shown to the user, never fatal. */
export const CAPTURE_WARNINGS = [
  "cookie-banner-detected",
  "page-height-truncated",
  "elements-truncated",
  "network-not-idle",
  /** The load event did not fire in time (often ads or trackers); the page was captured as shown. */
  "page-load-incomplete",
  "horizontal-overflow",
  /** The page asked for something at an internal address; the egress proxy refused it. */
  "blocked-requests",
] as const;
export const captureWarningSchema = z.enum(CAPTURE_WARNINGS);
export type CaptureWarning = z.infer<typeof captureWarningSchema>;

/** Result of capturing one viewport. Files are in storage; only their keys are kept here. */
export const captureResultSchema = z.object({
  viewport: viewportSchema,
  /** URL after redirects. */
  finalUrl: z.string(),
  /** HTTP status of the main document; null when there was no HTTP response. */
  httpStatus: z.int().nullable(),
  pageHeight: z.int(),
  /** Height that was screenshotted; less than pageHeight for very long pages. */
  capturedHeight: z.int(),
  screenshotKey: z.string(),
  /** Viewport-height slices of the screenshot, top to bottom (for the AI model). */
  segmentKeys: z.array(z.string()).min(1),
  domSummaryKey: z.string(),
  /** axe-core violations found on the loaded page (see axeReportSchema). */
  axeReportKey: z.string(),
  elementCount: z.int().nonnegative(),
  /** Time until the `load` event, in milliseconds; null when it did not fire in time. */
  loadMs: z.int().nonnegative().nullable(),
  warnings: z.array(captureWarningSchema),
});
export type CaptureResult = z.infer<typeof captureResultSchema>;

export const captureInputSchema = z.object({
  auditId: z.uuid(),
  url: z.string(),
});
export type CaptureInput = z.infer<typeof captureInputSchema>;

export const captureOutputSchema = z.object({
  captures: z.array(captureResultSchema),
  /** Null when Lighthouse was not run (it is optional, e.g. in fast tests). */
  lighthouse: lighthouseRunSchema.nullable(),
});
export type CaptureOutput = z.infer<typeof captureOutputSchema>;
