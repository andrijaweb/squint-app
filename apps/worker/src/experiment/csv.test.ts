import { describe, expect, it } from "vitest";
import { parseCsv, parseCsvRecords, toCsv } from "./csv";

describe("toCsv", () => {
  it("quotes only fields that need it and leaves null empty", () => {
    const csv = toCsv(
      ["a", "b", "c"],
      [
        ["plain", 'say "hi", twice', null],
        [1, true, "x\ny"],
      ],
    );
    expect(csv).toBe('a,b,c\nplain,"say ""hi"", twice",\n1,true,"x\ny"\n');
  });
});

describe("parseCsv", () => {
  it("reads back what toCsv wrote", () => {
    const rows = [
      ["čšž, đć", '"quoted"', ""],
      ["line\nbreak", "#nav > a", "1440 390"],
    ];
    expect(parseCsv(toCsv(["x", "y", "z"], rows))).toEqual([["x", "y", "z"], ...rows]);
  });

  it("accepts a BOM and CRLF line endings", () => {
    expect(parseCsv('﻿a,b\r\n1,"2\r\n3"\r\n')).toEqual([
      ["a", "b"],
      ["1", "2\r\n3"],
    ]);
  });

  it("rejects an unclosed quote", () => {
    expect(() => parseCsv('a\n"open')).toThrow(/quoted/);
  });
});

describe("parseCsvRecords", () => {
  it("maps rows by header, skips empty rows and fills missing trailing fields", () => {
    const records = parseCsvRecords("verdict,finding_id\nvalid,f1\n,\ninvalid\n", ["finding_id"]);
    expect(records).toEqual([
      { verdict: "valid", finding_id: "f1" },
      { verdict: "invalid", finding_id: "" },
    ]);
  });

  it("names missing required columns", () => {
    expect(() => parseCsvRecords("a\n1\n", ["finding_id", "verdict"])).toThrow(
      "CSV is missing columns: finding_id, verdict",
    );
  });
});
