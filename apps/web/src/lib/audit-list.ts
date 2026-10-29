import { PIPELINE_STAGES, type AuditStatus } from "@squint/shared";
import { messages } from "./messages";

/** Audits per page on the start page. */
export const PAGE_SIZE = 10;

export const STATUS_FILTERS = ["all", "done", "running", "failed"] as const;
export type StatusFilter = (typeof STATUS_FILTERS)[number];

/** The statuses each filter shows; "running" covers everything that has not finished. */
export const FILTER_STATUSES: Record<Exclude<StatusFilter, "all">, readonly AuditStatus[]> = {
  done: ["done"],
  running: ["queued", ...PIPELINE_STAGES],
  failed: ["failed"],
};

/** What the start page shows, read from its address (?page=2&q=gigatron&status=done). */
export interface ListParams {
  page: number;
  query: string;
  status: StatusFilter;
}

export const DEFAULT_LIST_PARAMS: ListParams = { page: 1, query: "", status: "all" };

type SearchParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

/**
 * Reads the list parameters from the address. Anything invalid falls back to the default,
 * so an edited or outdated link still shows a list instead of an error.
 */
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

/** The address of the start page with some parameters changed; defaults are left out. */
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

// Next.js scrolls a navigation to the top of the page, above the new-audit form. The
// pages jump to the list heading instead (#audits), where the new page starts; filters and
// search keep the scroll position (scroll={false}), because they sit at the top of the list.
export const pageHref = (params: ListParams, page: number) =>
  `${listHref(params, { page })}#audits`;

/**
 * The page typed into the page field: a number past the last page goes to the last one,
 * like the address does; anything that is not a whole number is ignored (null).
 */
export function pageFromInput(text: string, pages: number): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  return Math.min(Math.max(Number(text), 1), pages);
}

/** Escapes the characters LIKE treats as wildcards, so a search for "a_b" finds "a_b" only. */
export function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, (char) => `\\${char}`);
}

/**
 * Problems per priority (high, medium, low), or null when there is nothing to show: the
 * audit has not finished, or it was made before the merge stage, so its findings have no
 * priority (showing zeros would be untrue).
 */
export function priorityCounts(
  status: AuditStatus,
  counts: { findings: number; prioritized: number; high: number; medium: number; low: number },
): [number, number, number] | null {
  if (status !== "done") return null;
  if (counts.findings > 0 && counts.prioritized === 0) return null;
  return [counts.high, counts.medium, counts.low];
}

/** Up to two letters for the avatar: "Ana Petrović" → "AP"; no name → the email's first letter. */
export function initials(name: string, email: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const letters = words.slice(0, 2).map((word) => word.charAt(0));
  return (letters.join("") || email.charAt(0)).toUpperCase();
}

/** Dates are shown as people in Serbia read them, whatever time zone the server runs in. */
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

/** "Danas, 10:03", "Juče, 10:16", "3. okt, 15:01", or with the year when it is not this one. */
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

/** "euprava.gov.rs" and "/wiki/Нови_Сад" from a stored URL, for the list. */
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
    // A malformed percent sequence: show the path as stored.
  }
  return { host: parsed.hostname.replace(/^www\./, ""), path };
}

/** "7. okt 2026. u 12:03", for the header of an audit. */
export function auditDateTime(date: Date): string {
  return `${dayYearFormat.format(date)} u ${timeFormat.format(date)}`;
}
