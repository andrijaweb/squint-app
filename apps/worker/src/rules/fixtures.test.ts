import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { axeReportSchema, domSummarySchema, fixtureExpectationSchema } from "@squint/shared";
import { LocalStorage } from "@squint/storage";
import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { runCapture } from "../capture/run-capture";
import { runRules } from "./run-rules";

// Ground-truth check: capture every fixture with a real browser, run the rules, and
// require exactly the planted issues from expected.json. A missing issue is a recall
// problem, an extra one a precision problem; both fail the test. Heuristic issues (for
// the AI evaluation) are left out: the rules must not report them, so a fixture with only
// heuristic issues must come out clean.

const FIXTURES_DIR = path.resolve(import.meta.dirname, "../../../../fixtures");
const fixtures = readdirSync(FIXTURES_DIR, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

let dir: string;
let storage: LocalStorage;

beforeAll(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "squint-fixtures-"));
  storage = new LocalStorage(dir);
});

afterAll(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function readJson(key: string): Promise<unknown> {
  const file = await storage.get(key);
  if (!file) throw new Error(`Missing file ${key}`);
  return JSON.parse(file.data.toString("utf8"));
}

const key = (category: string, selector: string | null) => `${category} ${selector ?? "(page)"}`;
const unique = (values: string[]) => [...new Set(values)].sort();

describe("rules on the fixtures", { timeout: 60_000 }, () => {
  it.each(fixtures)("%s: finds exactly the planted issues", async (fixture) => {
    const expected = fixtureExpectationSchema.parse(
      JSON.parse(readFileSync(path.join(FIXTURES_DIR, fixture, "expected.json"), "utf8")),
    );
    const ruleIssues = expected.issues.filter((issue) => issue.heuristic === undefined);

    const { captures } = await runCapture(
      { auditId: randomUUID(), url: `${inject("fixturesUrl")}/${fixture}/` },
      // Lighthouse is left out here: its category scores are not planted issues, and it
      // would add 10–20 s per fixture. It has its own test (capture/lighthouse.test.ts).
      { storage, lighthouse: false, allowPrivateUrls: true },
    );
    const findings = runRules(
      await Promise.all(
        captures.map(async (capture) => ({
          summary: domSummarySchema.parse(await readJson(capture.domSummaryKey)),
          axeReport: axeReportSchema.parse(await readJson(capture.axeReportKey)),
        })),
      ),
    );

    expect(unique(findings.map((f) => key(f.category, f.selector)))).toEqual(
      unique(ruleIssues.map((i) => key(i.category, i.selector))),
    );

    // Issues tied to one viewport must be found at that viewport.
    for (const issue of ruleIssues.filter((i) => i.viewport !== undefined)) {
      const match = findings.find(
        (f) => f.category === issue.category && f.selector === issue.selector,
      );
      expect(match?.viewport, issue.id).toBe(issue.viewport);
    }
  });
});
