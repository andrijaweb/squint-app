// Minimal CSV (RFC 4180) for the experiment files: written by the export, read back by the
// metrics, and round-tripped through Google Sheets for labeling. Comma-separated, UTF-8,
// LF line endings (the repository normalizes to LF).

export type CsvValue = string | number | boolean | null | undefined;

function field(value: CsvValue): string {
  if (value === null || value === undefined) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(header: readonly string[], rows: readonly CsvValue[][]): string {
  return [header, ...rows].map((row) => row.map(field).join(",")).join("\n") + "\n";
}

/** Parses CSV text into rows of fields. Accepts a UTF-8 BOM and CRLF line endings. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let value = "";
  let quoted = false;
  let i = text.startsWith("﻿") ? 1 : 0;

  for (; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char !== '"') value += char;
      else if (text[i + 1] === '"') {
        value += '"';
        i += 1;
      } else quoted = false;
    } else if (char === '"') {
      quoted = true;
    } else if (char === ",") {
      row.push(value);
      value = "";
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i += 1;
      row.push(value);
      rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }
  if (quoted) throw new Error("CSV ends inside a quoted field");
  if (value !== "" || row.length > 0) {
    row.push(value);
    rows.push(row);
  }
  return rows;
}

/**
 * Rows as objects keyed by the header, so columns may be reordered (e.g. in a spreadsheet).
 * Empty rows are skipped; a required column that is missing is an error.
 */
export function parseCsvRecords(
  text: string,
  requiredColumns: readonly string[],
): Record<string, string>[] {
  const [header, ...rows] = parseCsv(text);
  if (!header) throw new Error("CSV is empty");
  const missing = requiredColumns.filter((column) => !header.includes(column));
  if (missing.length > 0) throw new Error(`CSV is missing columns: ${missing.join(", ")}`);
  return rows
    .filter((row) => row.some((value) => value.trim() !== ""))
    .map((row) => Object.fromEntries(header.map((column, index) => [column, row[index] ?? ""])));
}
