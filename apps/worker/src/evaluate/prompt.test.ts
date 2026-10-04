import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { NIELSEN_HEURISTICS } from "@squint/shared";
import { describe, expect, it } from "vitest";
import { PROMPT_VERSION } from "./config";
import { heuristicsText, loadPrompt } from "./prompt";

const PROMPTS = new URL("./prompts/", import.meta.url);
const manifest = JSON.parse(readFileSync(new URL("manifest.json", PROMPTS), "utf8")) as Record<
  string,
  Record<string, string>
>;
const versions = readdirSync(PROMPTS, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name);

const sha256 = (url: URL) => createHash("sha256").update(readFileSync(url)).digest("hex");

describe("prompt versions", () => {
  it("are all listed in manifest.json", () => {
    expect(Object.keys(manifest).sort()).toEqual(versions.sort());
  });

  // If this fails, a prompt file changed. A version used for results must never change:
  // create a new version folder instead. Only a version never used for results may have
  // its hash updated in manifest.json.
  it.each(versions)("%s matches its recorded hashes", (version) => {
    const folder = new URL(`${version}/`, PROMPTS);
    const files = readdirSync(folder).sort();
    expect(files).toEqual(Object.keys(manifest[version] ?? {}).sort());
    for (const file of files) {
      expect(sha256(new URL(file, folder)), `${version}/${file}`).toBe(manifest[version]?.[file]);
    }
  });
});

describe(`prompt ${PROMPT_VERSION}`, () => {
  const prompt = loadPrompt(PROMPT_VERSION);

  it("puts every Nielsen heuristic in exactly one group", () => {
    const grouped = prompt.rubric.groups.flatMap((group) => group.heuristics).sort();
    expect(grouped).toEqual([...NIELSEN_HEURISTICS].sort());
  });

  it("appends the severity scale to the system prompt", () => {
    expect(prompt.system).toContain("## Severity scale");
    expect(prompt.system).toContain("4: Critical");
  });

  it("lists the group's heuristics with what to look for", () => {
    const text = heuristicsText(prompt.rubric, "control-and-consistency");
    expect(text).toContain("H4 Consistency and standards");
    expect(text).not.toContain("H1 ");
    expect(() => heuristicsText(prompt.rubric, "no-such-group")).toThrow("Unknown heuristic group");
  });
});
