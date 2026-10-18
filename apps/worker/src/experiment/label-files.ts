import { readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { parseCsv, parseCsvRecords, toCsv } from "./csv";
import {
  applyLabels,
  GROUP_COLUMNS,
  groupRows,
  labelUpdates,
  SAMPLE_COLUMNS,
  sampleRows,
} from "./label-helpers";
import { experimentDir } from "./paths";

const GROUPS_FILE = "label-groups.csv";
const SAMPLE_FILE = "label-sample.csv";

const log = (message: string) => console.log(`[experiment] ${message}`);
const exists = (file: string) =>
  stat(file).then(
    () => true,
    () => false,
  );

async function readLabels(dir: string) {
  const text = await readFile(path.join(dir, "labels.csv"), "utf8");
  const header = parseCsv(text)[0] ?? [];
  return { header, rows: parseCsvRecords(text, ["finding_id", "target", "cluster"]) };
}

/** Writes a hand-filled file once; it is never overwritten, because it may hold labels. */
async function writeOnce(file: string, content: string): Promise<void> {
  if (await exists(file)) throw new Error(`${file} already exists and may hold labels`);
  await writeFile(file, content, { encoding: "utf8", flag: "wx" });
}

/** `pnpm experiment label-groups <name> <target,...>`: one row per group of the same problem. */
export async function writeLabelGroups(name: string, targets: string[]): Promise<void> {
  const dir = experimentDir(name);
  const { rows } = await readLabels(dir);
  const groups = groupRows(rows, targets);
  const file = path.join(dir, GROUPS_FILE);
  await writeOnce(file, toCsv(GROUP_COLUMNS, groups));
  const problems = groups.reduce((sum, group) => sum + Number(group[2]), 0);
  log(`${groups.length} groups for ${problems} AI problems of ${targets.join(", ")}: ${file}`);
}

/** `pnpm experiment label-sample <name> <per-target> <seed>`: a random sample to label. */
export async function writeLabelSample(name: string, perTarget: number, seed: number) {
  const dir = experimentDir(name);
  const { rows } = await readLabels(dir);
  const sample = sampleRows(rows, perTarget, seed);
  const file = path.join(dir, SAMPLE_FILE);
  await writeOnce(
    file,
    toCsv(
      SAMPLE_COLUMNS,
      sample.map((row) =>
        SAMPLE_COLUMNS.map((column) =>
          column === "verdict" || column === "note" ? null : row[column],
        ),
      ),
    ),
  );
  log(`${sample.length} of ${rows.length} AI problems sampled (seed ${seed}): ${file}`);
}

/**
 * `pnpm experiment apply-labels <name>`: copies the filled-in group and sample files into
 * labels.csv, which the metrics read. Running it again gives the same labels.csv.
 */
export async function applyLabelFiles(name: string): Promise<void> {
  const dir = experimentDir(name);
  const { header, rows } = await readLabels(dir);
  const read = async (file: string, required: string[]) =>
    (await exists(path.join(dir, file)))
      ? parseCsvRecords(await readFile(path.join(dir, file), "utf8"), required)
      : [];
  const groups = await read(GROUPS_FILE, ["finding_ids", "group", "verdict"]);
  const sample = await read(SAMPLE_FILE, ["finding_id", "verdict"]);
  if (groups.length === 0 && sample.length === 0) {
    throw new Error(`Neither ${GROUPS_FILE} nor ${SAMPLE_FILE} found in ${dir}`);
  }
  const updates = labelUpdates(groups, sample);
  const updated = applyLabels(rows, updates);
  await writeFile(
    path.join(dir, "labels.csv"),
    toCsv(
      header,
      updated.map((row) => header.map((column) => row[column])),
    ),
  );
  log(`labels for ${updates.size} AI problems written to labels.csv`);
}
