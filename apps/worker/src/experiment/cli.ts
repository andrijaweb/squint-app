// `pnpm experiment <command> <name>`, where <name> is a folder in experiments/ (or, for a
// dry run with the demo model, in .data/experiments/). See experiments/README.md.

import { experimentNameSchema } from "@squint/shared";

const USAGE = `Usage: pnpm experiment <command> <name> [arguments]

  run <name>                          run the audits of plan.json that are not complete yet
  export <name>                       write the results to CSV files in experiments/<name>/
  metrics <name>                      compute metrics from the exported files and labels.csv
  label-groups <name> <target,...>    one row per group of the same AI problem, to label
  label-sample <name> <n> <seed>      a random sample of n AI problems per target, to label
  apply-labels <name>                 copy the labeled groups and sample into labels.csv`;

const [command, rawName, ...args] = process.argv.slice(2);
const name = experimentNameSchema.safeParse(rawName);

/** A whole number from the command line, or the usage text as the error. */
function count(value: string | undefined): number {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) throw new Error(USAGE);
  return parsed;
}

try {
  if (!name.success) throw new Error(USAGE);
  // Imported per command: only `run` and `export` need the database.
  switch (command) {
    case "run": {
      const { runExperiment } = await import("./run-experiment");
      await runExperiment(name.data);
      break;
    }
    case "export": {
      const { exportExperiment } = await import("./export");
      await exportExperiment(name.data);
      break;
    }
    case "metrics": {
      const { reportMetrics } = await import("./metrics-report");
      await reportMetrics(name.data);
      break;
    }
    case "label-groups": {
      const targets = (args[0] ?? "").split(",").filter((t) => t !== "");
      if (targets.length === 0) throw new Error(USAGE);
      const { writeLabelGroups } = await import("./label-files");
      await writeLabelGroups(name.data, targets);
      break;
    }
    case "label-sample": {
      const { writeLabelSample } = await import("./label-files");
      await writeLabelSample(name.data, count(args[0]), count(args[1]));
      break;
    }
    case "apply-labels": {
      const { applyLabelFiles } = await import("./label-files");
      await applyLabelFiles(name.data);
      break;
    }
    default:
      throw new Error(USAGE);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
