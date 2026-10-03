import { z } from "zod";

/** Lighthouse categories that are run; their IDs come from Lighthouse. */
export const LIGHTHOUSE_CATEGORIES = [
  "performance",
  "accessibility",
  "best-practices",
  "seo",
] as const;
export const lighthouseCategorySchema = z.enum(LIGHTHOUSE_CATEGORIES);
export type LighthouseCategory = z.infer<typeof lighthouseCategorySchema>;

/** Lighthouse shows scores of 0.9 and above as passing (green). */
export const LIGHTHOUSE_PASSING_SCORE = 0.9;

/**
 * Scores 0–1 per category; null when Lighthouse could not score it, missing when the run
 * failed altogether. (partialRecord: z.record with enum keys would require every key.)
 */
export const lighthouseScoresSchema = z.partialRecord(
  lighthouseCategorySchema,
  z.number().min(0).max(1).nullable(),
);
export type LighthouseScores = z.infer<typeof lighthouseScoresSchema>;

/**
 * The part of a Lighthouse result that is kept: category scores and, per category, the
 * audits that lowered the score. The full result (several MB) is not stored.
 */
export const lighthouseReportSchema = z.object({
  lighthouseVersion: z.string(),
  /** "mobile" with Lighthouse's default emulation (412 px wide), as on PageSpeed Insights. */
  formFactor: z.enum(["mobile", "desktop"]),
  screenWidth: z.int().positive(),
  finalUrl: z.string(),
  fetchTime: z.string(),
  /** Set when Lighthouse could not audit the page; scores are then null. */
  runtimeError: z.object({ code: z.string(), message: z.string() }).nullable(),
  /** Lighthouse's own warnings, e.g. that the page loaded too slowly; scores are less reliable then. */
  runWarnings: z.array(z.string()).default([]),
  categories: z.array(
    z.object({
      id: lighthouseCategorySchema,
      title: z.string(),
      score: z.number().min(0).max(1).nullable(),
      /** Audits with weight > 0 that scored below 0.9, worst first. */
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

/** What the capture stage records about its Lighthouse run. */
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
