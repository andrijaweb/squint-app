import type { FindingView } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.findings;

const SEVERITY_STYLES: Record<number, string> = {
  4: "bg-red-100 text-red-900",
  3: "bg-orange-100 text-orange-900",
  2: "bg-amber-100 text-amber-900",
  1: "bg-neutral-100 text-neutral-800",
};

interface ElementItem {
  selector: string | null;
  description: string;
  viewports: number[];
}

interface CategoryGroup {
  category: string;
  title: string;
  recommendation: string;
  severity: number;
  items: ElementItem[];
}

/**
 * One card per kind of problem, with the affected elements inside. The same element is
 * usually found at every viewport, so it is listed once with its viewports. Shown while the
 * audit runs and for audits made before the merge stage; merged audits show AuditReport.
 */
function groupFindings(findings: FindingView[]): CategoryGroup[] {
  const groups = new Map<string, CategoryGroup>();
  for (const finding of findings) {
    let group = groups.get(finding.category);
    if (!group) {
      group = {
        category: finding.category,
        title: finding.title,
        recommendation: finding.recommendation,
        severity: finding.severity,
        items: [],
      };
      groups.set(finding.category, group);
    }
    group.severity = Math.max(group.severity, finding.severity);
    const item = group.items.find((i) => i.selector === finding.selector);
    if (item) item.viewports.push(finding.viewport);
    else
      group.items.push({
        selector: finding.selector,
        description: finding.description,
        viewports: [finding.viewport],
      });
  }
  return [...groups.values()].sort(
    (a, b) => b.severity - a.severity || b.items.length - a.items.length,
  );
}

export function SeverityBadge({ severity }: { severity: number }) {
  return (
    <span className={cn("rounded px-2 py-0.5 text-xs font-medium", SEVERITY_STYLES[severity])}>
      {t.severity[severity]}
    </span>
  );
}

export function ElementLine({ item }: { item: ElementItem }) {
  return (
    <div className="grid gap-1">
      <p className="text-sm">{item.description}</p>
      <p className="text-xs break-all text-muted-foreground">
        {t.viewports(item.viewports)} · <code>{item.selector ?? t.wholePage}</code>
      </p>
    </div>
  );
}

/** Findings of the deterministic rules; AI findings are shown by AiFindings. */
export function AuditFindings({ findings }: { findings: FindingView[] }) {
  const groups = groupFindings(findings.filter((finding) => finding.source === "rule"));

  return (
    <section aria-labelledby="findings" className="grid gap-4">
      <h2 id="findings" className="text-lg font-medium">
        {t.title}
      </h2>
      {groups.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.none}</p>
      ) : (
        <ul className="grid gap-3">
          {groups.map((group) => (
            <li key={group.category} className="grid gap-3 rounded-lg border p-4">
              <div className="flex flex-wrap items-center gap-2">
                <SeverityBadge severity={group.severity} />
                <h3 className="font-medium">{group.title}</h3>
                {group.items.length > 1 && (
                  <span className="text-sm text-muted-foreground">
                    · {t.elements(group.items.length)}
                  </span>
                )}
              </div>

              {group.items.length === 1 && group.items[0] ? (
                <ElementLine item={group.items[0]} />
              ) : (
                <details className="text-sm">
                  <summary className="cursor-pointer py-3">
                    {t.showElements(group.items.length)}
                  </summary>
                  <ul className="mt-3 grid gap-3">
                    {group.items.map((item) => (
                      <li key={item.selector ?? "page"}>
                        <ElementLine item={item} />
                      </li>
                    ))}
                  </ul>
                </details>
              )}

              <p className="text-sm">
                <span className="font-medium">{t.recommendation}:</span> {group.recommendation}
              </p>
              <p className="text-xs text-muted-foreground">{group.category}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
