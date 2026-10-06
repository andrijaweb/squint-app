// `pnpm experiment <command> <name>`, where <name> is a folder in experiments/ (or, for a
// dry run with the demo model, in .data/experiments/). See experiments/README.md.

import { experimentNameSchema } from "@squint/shared";

const USAGE = `Usage: pnpm experiment <command> <name>

  run <name>      run the audits of experiments/<name>/plan.json that are not complete yet
  export <name>   write the results to CSV files in experiments/<name>/
  metrics <name>  compute metrics from the exported files and labels.csv`;

const [command, rawName] = process.argv.slice(2);
const name = experimentNameSchema.safeParse(rawName);

try {
  if (!name.success) throw new Error(USAGE);
  // Imported per command: `metrics` only reads files and needs no database or env.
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
    default:
      throw new Error(USAGE);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
