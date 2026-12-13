import { PIPELINE_STAGES, type AuditStatus } from "@squint/shared";
import { messages } from "./messages";

export const PAGE_SIZE = 10;

export const STATUS_FILTERS = ["all", "done", "running", "failed"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

// "running" covers every status that has not finished.
export const FILTER_STATUSES: Record<Exclude<StatusFilter, "all">, readonly AuditStatus[]> = {
  done: ["done"],
  running: ["queued", ...PIPELINE_STAGES],
  failed: ["failed"],
};

// Read from the address, e.g. ?page=2&q=gigatron&status=done
export interface ListParams {
  page: number;
  query: string;
  status: StatusFilter;
}

export const DEFAULT_LIST_PARAMS: ListParams = { page: 1, query: "", status: "all" };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

// Invalid values fall back to the defaults, so an old link still shows a list.
export function parseListParams(params: SearchParams): ListParams {
  const page = Number(first(params.page));
  const status = first(params.status);
  return {
    page: Number.isInteger(page) && page >= 1 ? page : 1,
    query: first(params.q).trim().slice(0, 200),
    status: (STATUS_FILTERS as readonly string[]).includes(status)
      ? (status as StatusFilter)
      : "all",
  };
}

export function listHref(params: ListParams, change: Partial<ListParams>): string {
  const next = { ...params, ...change };
  const search = new URLSearchParams();
  if (next.query !== "") search.set("q", next.query);
  if (next.status !== "all") search.set("status", next.status);
  if (next.page > 1) search.set("page", String(next.page));
  const query = search.toString();
  return query === "" ? "/dashboard" : `/dashboard?${query}`;
}

export function pageCount(total: number): number {
  return Math.max(1, Math.ceil(total / PAGE_SIZE));
}

// Page links jump to the list heading (#audits) instead of the top of the page.
export const pageHref = (params: ListParams, page: number) =>
  `${listHref(params, { page })}#audits`;

// A number past the last page goes to the last page; anything else is ignored (null).
export function pageFromInput(text: string, pages: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  return Math.min(Math.max(Number(text), 1), pages);
}

// Escapes LIKE wildcards, so a search for "a_b" finds only "a_b".
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

// Null when the audit has not finished or its findings have no priority.
export function priorityCounts(
  status: AuditStatus,
  counts: { findings: number; prioritized: number; high: number; medium: number; low: number },
): [number, number, number] | null {
  if (status !== "done") return null;
  if (counts.findings > 0 && counts.prioritized === 0) return null;
  return [counts.high, counts.medium, counts.low];
}

// "Ana Petrović" -> "AP"; without a name, the first letter of the email.
export function initials(name: string, email: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => word.charAt(0));
  return (letters.join("") || email.charAt(0)).toUpperCase();
}

// Dates are shown in Serbian time, whatever time zone the server uses.
const TIME_ZONE = "Europe/Belgrade";
const dayKey = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const timeFormat = new Intl.DateTimeFormat("sr-Latn-RS", {
  timeZone: TIME_ZONE,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dayFormat = new Intl.DateTimeFormat("sr-Latn-RS", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
});
const dayYearFormat = new Intl.DateTimeFormat("sr-Latn-RS", {
  timeZone: TIME_ZONE,
  day: "numeric",
  month: "short",
  year: "numeric",
});

// e.g. "Danas, 10:03", "Juče, 10:16", "3. okt, 15:01"
export function auditDateLabel(date: Date, now: Date): string {
  const t = messages.dashboard;
  const time = timeFormat.format(date);
  const day = dayKey.format(date);
  const today = dayKey.format(now);
  const [year, month, dayOfMonth] = today.split("-").map(Number) as [number, number, number];
  const yesterday = new Date(Date.UTC(year, month - 1, dayOfMonth - 1)).toISOString().slice(0, 10);

  if (day === today) return `${t.today}, ${time}`;
  if (day === yesterday) return `${t.yesterday}, ${time}`;
  const sameYear = day.slice(0, 4) === today.slice(0, 4);
  return `${(sameYear ? dayFormat : dayYearFormat).format(date)}, ${time}`;
}

export function splitUrl(url: string): { host: string; path: string } {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { host: url, path: "" };
  }
  const raw = parsed.pathname + parsed.search;
  let path = raw;
  try {
    path = decodeURI(raw);
  } catch {
    // Invalid percent encoding: show the path as stored.
  }
  return { host: parsed.hostname.replace(/^www\./, ""), path };
}

// e.g. "7. okt 2026. u 12:03"
export function auditDateTime(date: Date): string {
  return `${dayYearFormat.format(date)} u ${timeFormat.format(date)}`;
}
