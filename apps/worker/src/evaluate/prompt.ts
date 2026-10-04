import { readFileSync } from "node:fs";
import { rubricSchema, type Rubric } from "@squint/shared";

/** A prompt version as the model sees it. Files: prompts/<version>/{system.md,rubric.json}. */
export interface Prompt {
  version: string;
  rubric: Rubric;
  /** system.md followed by the rubric's severity scale; identical for every call. */
  system: string;
}

export function loadPrompt(version: string): Prompt {
  const folder = new URL(`./prompts/${version}/`, import.meta.url);
  const systemText = readFileSync(new URL("system.md", folder), "utf8").trim();
  const rubric = rubricSchema.parse(
    JSON.parse(readFileSync(new URL("rubric.json", folder), "utf8")),
  );
  const scale = Object.entries(rubric.severityScale)
    .map(([level, meaning]) => `${level}: ${meaning}`)
    .join("\n");
  return { version, rubric, system: `${systemText}\n\n${scale}\n` };
}

/** The part of the request that changes per call: which heuristics to evaluate. */
export function heuristicsText(rubric: Rubric, groupId: string): string {
  const group = rubric.groups.find((g) => g.id === groupId);
  if (!group) throw new Error(`Unknown heuristic group: ${groupId}`);
  const sections = group.heuristics.map((id) => {
    const heuristic = rubric.heuristics.find((h) => h.id === id);
    if (!heuristic) throw new Error(`Heuristic ${id} of group ${groupId} is not in the rubric`);
    return [`${heuristic.id} ${heuristic.name}`, ...heuristic.lookFor.map((l) => `- ${l}`)].join(
      "\n",
    );
  });
  return `Evaluate these heuristics:\n\n${sections.join("\n\n")}`;
}
