import { z } from "zod";

export const LIGHTHOUSE_CATEGORIES = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
] as const;
export const lighthouseCategorySchema = z.enum(LIGHTHOUSE_CATEGORIES);
export type LighthouseCategory = z.infer<typeof lighthouseCategorySchema>;

// Lighthouse shows 0.9 and above as passing.
export const LIGHTHOUSE_PASSING_SCORE = 0.9;

// Scores 0-1 per category. partialRecord, because z.record with enum keys requires every key.
export const lighthouseScoresSchema = z.partialRecord(
  lighthouseCategorySchema,
  z.number().min(0).max(1).nullable(),
);
export type LighthouseScores = z.infer<typeof lighthouseScoresSchema>;

// The part of a Lighthouse result that is kept; the full result is several MB.
export const lighthouseReportSchema = z.object({
  lighthouseVersion: z.string(),
  // "mobile" uses Lighthouse's default 412 px emulation, as PageSpeed Insights
  formFactor: z.enum(["mobile", "desktop"]),
  screenWidth: z.int().positive(),
  finalUrl: z.string(),
  fetchTime: z.string(),
  // Set when Lighthouse could not audit the page
  runtimeError: z.object({ code: z.string(), message: z.string() }).nullable(),
  runWarnings: z.array(z.string()).default([]),
  categories: z.array(
    z.object({
      id: lighthouseCategorySchema,
      title: z.string(),
      score: z.number().min(0).max(1).nullable(),
      // Audits that lowered the score, worst first
      failingAudits: z.array(
        z.object({
          id: z.string(),
          title: z.string(),
          score: z.number().min(0).max(1),
          weight: z.number(),
          displayValue: z.string().nullable(),
        }),
      ),
    }),
  ),
});
export type LighthouseReport = z.infer<typeof lighthouseReportSchema>;

export const lighthouseRunSchema = z.object({
  reportKey: z.string(),
  lighthouseVersion: z.string(),
  formFactor: z.enum(["mobile", "desktop"]),
  scores: lighthouseScoresSchema,
  runtimeError: z.string().nullable(),
  runWarnings: z.array(z.string()),
  durationMs: z.int().nonnegative(),
});
export type LighthouseRun = z.infer<typeof lighthouseRunSchema>;
