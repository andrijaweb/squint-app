import {
  LIGHTHOUSE_CATEGORIES,
  LIGHTHOUSE_PASSING_SCORE,
  lighthouseReportSchema,
  type LighthouseReport,
} from "@squint/shared";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  LIGHTHOUSE_LOCALE,
  LIGHTHOUSE_MAX_WAIT_FOR_LOAD_MS,
  LIGHTHOUSE_TIMEOUT_MS,
} from "./config";

type Lighthouse = typeof import("lighthouse").default;
type Lhr = NonNullable<Awaited<ReturnType<Lighthouse>>>["lhr"];

const CHILD_SCRIPT = fileURLToPath(new URL("./lighthouse-child.mjs", import.meta.url));

/**
 * Lighthouse runs in a separate plain Node process (lighthouse-child.mjs), for two reasons:
 * - loaded inside the worker under `pnpm dev` (tsx watch, parallel scripts) it hung for
 *   good while loading on Windows; in its own process with no stdin it does not;
 * - a hanging or crashing run can be killed after a timeout without taking the worker
 *   (and the audit's other results) down with it.
 */
function runChild(args: string[]): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [CHILD_SCRIPT, ...args], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk: string) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk: string) => (stderr += chunk));
    const timer = setTimeout(() => child.kill(), LIGHTHOUSE_TIMEOUT_MS);
    child.on("error", reject);
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      if (code === 0) return resolve(stdout);
      const lastLine = stderr.trim().split("\n").pop() ?? "";
      reject(
        new Error(
          signal
            ? `Lighthouse did not finish within ${LIGHTHOUSE_TIMEOUT_MS / 1000} s`
            : `Lighthouse exited with code ${code}: ${lastLine}`,
        ),
      );
    });
  });
}

/**
 * Runs Lighthouse with its default (mobile) settings against the browser that listens on
 * the given debugging port. Never throws: a failed run is returned as a report with a
 * runtimeError, because one tool failing should not end the whole audit.
 */
export async function runLighthouse(url: string, port: number): Promise<LighthouseReport> {
  try {
    const output = await runChild([
      url,
      String(port),
      LIGHTHOUSE_LOCALE,
      LIGHTHOUSE_CATEGORIES.join(","),
      String(LIGHTHOUSE_MAX_WAIT_FOR_LOAD_MS),
    ]);
    return compactReport(JSON.parse(output) as Lhr);
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).split("\n")[0];
    return {
      lighthouseVersion: "unknown",
      formFactor: "mobile",
      screenWidth: 412,
      finalUrl: url,
      fetchTime: new Date().toISOString(),
      runtimeError: { code: "LIGHTHOUSE_FAILED", message: message ?? "" },
      runWarnings: [],
      categories: [],
    };
  }
}

/** Keeps the scores and, per category, the weighted audits that lowered the score. */
function compactReport(lhr: Lhr): LighthouseReport {
  return lighthouseReportSchema.parse({
    lighthouseVersion: lhr.lighthouseVersion,
    formFactor: lhr.configSettings.formFactor,
    screenWidth: lhr.configSettings.screenEmulation.width,
    finalUrl: lhr.finalDisplayedUrl,
    fetchTime: lhr.fetchTime,
    runtimeError: lhr.runtimeError
      ? { code: lhr.runtimeError.code, message: lhr.runtimeError.message }
      : null,
    runWarnings: lhr.runWarnings,
    categories: LIGHTHOUSE_CATEGORIES.flatMap((id) => {
      const category = lhr.categories[id];
      if (!category) return [];
      const failingAudits = category.auditRefs
        // Only audits with a weight change the category score.
        .filter((ref) => ref.weight > 0)
        .flatMap((ref) => {
          const audit = lhr.audits[ref.id];
          if (!audit || audit.score === null || audit.score >= LIGHTHOUSE_PASSING_SCORE) return [];
          return [
            {
              id: audit.id,
              title: audit.title,
              score: audit.score,
              weight: ref.weight,
              displayValue: audit.displayValue ?? null,
            },
          ];
        })
        .sort((a, b) => a.score - b.score || b.weight - a.weight);
      return [{ id, title: category.title, score: category.score, failingAudits }];
    }),
  });
}
