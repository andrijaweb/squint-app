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

// Every fixture must give exactly the planted issues from expected.json. Heuristic issues
// are for the AI, so the rules must not report them.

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
      // Lighthouse has its own test.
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

    for (const issue of ruleIssues.filter((i) => i.viewport !== undefined)) {
      const match = findings.find(
        (f) => f.category === issue.category && f.selector === issue.selector,
      );
      expect(match?.viewport, issue.id).toBe(issue.viewport);
    }
  });
});
