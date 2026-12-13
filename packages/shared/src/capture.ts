import { z } from "zod";
import { bboxSchema } from "./finding";
import { lighthouseRunSchema } from "./lighthouse-report";

export const viewportSchema = z.object({
  width: z.int().positive(),
  height: z.int().positive(),
  mobile: z.boolean(),
});
export type Viewport = z.infer<typeof viewportSchema>;

// Every page is captured at these widths. Changing them changes all results.
export const VIEWPORTS: readonly Viewport[] = [
  { width: 1440, height: 900, mobile: false },
  { width: 768, height: 1024, mobile: false },
  { width: 390, height: 844, mobile: true },
];

// One visible element of the page, as the rules and the AI model see it.
export const domElementSchema = z.object({
  selector: z.string(),
  tag: z.string(),
  role: z.string().nullable(),
  text: z.string(),
  bbox: bboxSchema,
  fontSize: z.number(),
  // Null when the computed value is `normal`
  lineHeight: z.number().nullable(),
  color: z.string(),
  // Nearest backgrounds composited over white; images are ignored
  backgroundColor: z.string(),
  headingLevel: z.int().min(1).max(6).nullable().default(null),
  // A link inside a run of text. WCAG exempts it from the target size rule.
  inlineInText: z.boolean().default(false),
});
export type DomElement = z.infer<typeof domElementSchema>;

export const domSummarySchema = z.object({
  url: z.string(),
  viewport: viewportSchema,
  pageHeight: z.int(),
  pageWidth: z.int(),
  elements: z.array(domElementSchema),
  // The page had more visible elements than the summary keeps
  truncated: z.boolean(),
  cookieBannerDetected: z.boolean(),
  // How often each spacing value (px) is used. Horizontal margins are left out,
  // because `margin: auto` gives arbitrary values.
  spacing: z.array(z.object({ value: z.number(), count: z.int().positive() })).default([]),
});
export type DomSummary = z.infer<typeof domSummarySchema>;

// Problems noticed while capturing; shown to the user, never fatal.
export const CAPTURE_WARNINGS = [
  "cookie-banner-detected",
  "page-height-truncated",
  "elements-truncated",
  "network-not-idle",
  "page-load-incomplete",
  "horizontal-overflow",
  "blocked-requests",
] as const;
export const captureWarningSchema = z.enum(CAPTURE_WARNINGS);
export type CaptureWarning = z.infer<typeof captureWarningSchema>;

// Files are in storage; only their keys are kept here.
export const captureResultSchema = z.object({
  viewport: viewportSchema,
  finalUrl: z.string(),
  httpStatus: z.int().nullable(),
  pageHeight: z.int(),
  // Less than pageHeight for very long pages
  capturedHeight: z.int(),
  screenshotKey: z.string(),
  // Viewport-height slices of the screenshot, for the AI model
  segmentKeys: z.array(z.string()).min(1),
  domSummaryKey: z.string(),
  axeReportKey: z.string(),
  elementCount: z.int().nonnegative(),
  // Null when the load event did not fire in time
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
  // Lighthouse is optional, e.g. in fast tests
  lighthouse: lighthouseRunSchema.nullable(),
});
export type CaptureOutput = z.infer<typeof captureOutputSchema>;
