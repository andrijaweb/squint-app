import { describe, expect, it } from "vitest";
import {
  auditDateLabel,
  auditDateTime,
  DEFAULT_LIST_PARAMS,
  escapeLike,
  initials,
  listHref,
  pageCount,
  pageFromInput,
  parseListParams,
  priorityCounts,
  splitUrl,
} from "./audit-list";

describe("parseListParams", () => {
  it("reads page, search and status", () => {
    expect(parseListParams({ page: "3", q: " gigatron ", status: "failed" })).toEqual({
      page: 3,
      query: "gigatron",
      status: "failed",
    });
  });

  it.each([
    [{}, DEFAULT_LIST_PARAMS],
    [{ page: "0" }, DEFAULT_LIST_PARAMS],
    [{ page: "-2" }, DEFAULT_LIST_PARAMS],
    [{ page: "1.5" }, DEFAULT_LIST_PARAMS],
    [{ page: "abc" }, DEFAULT_LIST_PARAMS],
    [{ status: "deleted" }, DEFAULT_LIST_PARAMS],
  ])("falls back to the default for %j", (params, expected) => {
    expect(parseListParams(params)).toEqual(expected);
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseListParams({ page: ["2", "5"] }).page).toBe(2);
  });
});

describe("listHref", () => {
  it("leaves out default values", () => {
    expect(listHref(DEFAULT_LIST_PARAMS, {})).toBe("/dashboard");
  });

  it("keeps the search and filter when the page changes", () => {
    const params = { page: 1, query: "rs", status: "done" as const };
    expect(listHref(params, { page: 2 })).toBe("/dashboard?q=rs&status=done&page=2");
  });

  it("encodes the search", () => {
    expect(listHref(DEFAULT_LIST_PARAMS, { query: "nbs.rs/o nama" })).toBe(
      "/dashboard?q=nbs.rs%2Fo+nama",
    );
  });
});

describe("pageCount", () => {
  it.each([
    [0, 1],
    [1, 1],
    [10, 1],
    [11, 2],
    [70, 7],
  ])("%i audits → %i pages", (total, pages) => {
    expect(pageCount(total)).toBe(pages);
  });
});

describe("pageFromInput", () => {
  it.each([
    ["5", 5],
    [" 3 ", 3],
    ["12", 12],
    ["99", 12],
    ["0", 1],
  ])("%j of 12 pages → %i", (text, page) => {
    expect(pageFromInput(text, 12)).toBe(page);
  });

  it.each(["", "abc", "-2", "2.5", "1e3"])("ignores %j", (text) => {
    expect(pageFromInput(text, 12)).toBeNull();
  });
});

describe("escapeLike", () => {
  it("escapes LIKE wildcards and the escape character", () => {
    expect(escapeLike("50%_off\\x")).toBe("50\\%\\_off\\\\x");
  });
});

describe("priorityCounts", () => {
  const counts = { findings: 9, prioritized: 5, high: 1, medium: 3, low: 1 };

  it("returns the counts of a finished audit", () => {
    expect(priorityCounts("done", counts)).toEqual([1, 3, 1]);
  });

  it("is empty while the audit runs", () => {
    expect(priorityCounts("evaluating", counts)).toBeNull();
  });

  it("is empty for audits made before the merge stage (findings without priority)", () => {
    expect(priorityCounts("done", { ...counts, prioritized: 0 })).toBeNull();
  });

  it("shows zeros for a finished audit without findings", () => {
    expect(
      priorityCounts("done", { findings: 0, prioritized: 0, high: 0, medium: 0, low: 0 }),
    ).toEqual([0, 0, 0]);
  });
});

describe("initials", () => {
  it.each([
    ["Ana Petrović", "ana@primer.rs", "AP"],
    ["ana maria petrović", "ana@primer.rs", "AM"],
    ["Ana", "ana@primer.rs", "A"],
    ["  ", "ana@primer.rs", "A"],
  ])("%j → %s", (name, email, expected) => {
    expect(initials(name, email)).toBe(expected);
  });
});

describe("auditDateLabel", () => {
  // 2026-10-07 14:00 in Belgrade (UTC+2 in October).
  const now = new Date("2026-10-07T12:00:00Z");

  it("says today", () => {
    expect(auditDateLabel(new Date("2026-10-07T08:03:00Z"), now)).toBe("Danas, 10:03");
  });

  it("says yesterday", () => {
    expect(auditDateLabel(new Date("2026-10-06T08:16:00Z"), now)).toBe("Juče, 10:16");
  });

  it("uses the Belgrade day, not the UTC day", () => {
    // 23:30 UTC on 6 October is already 7 October in Belgrade.
    expect(auditDateLabel(new Date("2026-10-06T23:30:00Z"), now)).toBe("Danas, 01:30");
  });

  it("shows an earlier day of this year without the year", () => {
    expect(auditDateLabel(new Date("2026-10-03T13:01:00Z"), now)).toBe("3. okt, 15:01");
  });

  it("shows the year for an older date", () => {
    expect(auditDateLabel(new Date("2025-12-30T13:01:00Z"), now)).toBe("30. dec 2025., 14:01");
  });

  it("handles yesterday across a month boundary", () => {
    const firstOfMonth = new Date("2026-11-01T10:00:00Z");
    expect(auditDateLabel(new Date("2026-10-31T10:00:00Z"), firstOfMonth)).toBe("Juče, 11:00");
  });
});

describe("splitUrl", () => {
  it.each([
    ["https://www.euprava.gov.rs/", "euprava.gov.rs", "/"],
    [
      "https://sr.wikipedia.org/wiki/%D0%9D%D0%BE%D0%B2%D0%B8_%D0%A1%D0%B0%D0%B4",
      "sr.wikipedia.org",
      "/wiki/Нови_Сад",
    ],
    ["https://example.com/a?b=1", "example.com", "/a?b=1"],
  ])("%s", (url, host, path) => {
    expect(splitUrl(url)).toEqual({ host, path });
  });

  it("keeps a malformed percent sequence as it is", () => {
    expect(splitUrl("https://example.com/%E0%A4%A")).toEqual({
      host: "example.com",
      path: "/%E0%A4%A",
    });
  });
});

describe("auditDateTime", () => {
  it("writes the full date and time in Belgrade", () => {
    expect(auditDateTime(new Date("2026-10-07T10:03:00Z"))).toBe("7. okt 2026. u 12:03");
  });
});
