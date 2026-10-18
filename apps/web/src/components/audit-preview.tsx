import { CameraIcon, FileTextIcon, ListChecksIcon, LockIcon } from "lucide-react";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.dashboard;
const STEP_ICONS = [CameraIcon, ListChecksIcon, FileTextIcon];

function Bar({ className }: { className: string }) {
  return <div className={cn("h-2 rounded-xs bg-skeleton-muted", className)} />;
}

/**
 * The browser window next to the new-audit form: its address bar repeats what the user
 * types, the three devices are the three widths Squint captures, and the steps are the
 * stages of the analysis in plain words.
 */
export function AuditPreview({ url }: { url: string }) {
  const shown = url.trim();

  return (
    <div className="min-w-0 overflow-hidden rounded-xl bg-card text-card-foreground">
      <div aria-hidden className="flex items-center gap-3 border-b bg-muted px-4 py-3">
        <span className="hidden gap-2 sm:flex">
          <span className="size-3 rounded-full bg-border" />
          <span className="size-3 rounded-full bg-border" />
          <span className="size-3 rounded-full bg-border" />
        </span>
        <span className="flex h-8 min-w-0 flex-1 items-center gap-2 rounded-full border bg-card px-3 font-mono text-sm">
          <LockIcon className="size-4 shrink-0 text-muted-foreground" />
          <span className={cn("truncate", shown ? "text-foreground" : "text-muted-foreground")}>
            {shown || messages.audit.urlPlaceholder}
          </span>
        </span>
      </div>

      <div className="flex flex-col gap-8 px-4 py-6 sm:p-8">
        <div aria-hidden className="flex items-end justify-center gap-4 sm:gap-8">
          <div className="flex flex-col items-center gap-3">
            <div className="flex flex-col items-center">
              <div className="flex h-20 w-32 flex-col gap-2 rounded-lg border-2 border-input p-3 sm:h-30 sm:w-50">
                <div className="h-2 w-2/5 rounded-xs bg-skeleton" />
                <Bar className="w-4/5" />
                <Bar className="w-3/5" />
              </div>
              <div className="h-3 w-2 bg-input" />
              <div className="h-1 w-12 rounded-xs bg-input" />
            </div>
            <span className="text-sm text-muted-foreground">{t.devices.desktop}</span>
          </div>
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-22 w-16 flex-col gap-2 rounded-lg border-2 border-input p-2 sm:h-32 sm:w-24">
              <div className="h-2 w-3/5 rounded-xs bg-skeleton" />
              <Bar className="w-full" />
              <Bar className="w-3/4" />
            </div>
            <span className="text-sm text-muted-foreground">{t.devices.tablet}</span>
          </div>
          <div className="flex flex-col items-center gap-3">
            <div className="flex h-16 w-9 flex-col gap-1 rounded-lg border-2 border-input px-1 py-2 sm:h-22 sm:w-12">
              <div className="h-1 w-3/4 rounded-xs bg-skeleton" />
              <div className="h-1 w-full rounded-xs bg-skeleton-muted" />
              <div className="h-1 w-4/5 rounded-xs bg-skeleton-muted" />
            </div>
            <span className="text-sm text-muted-foreground">{t.devices.mobile}</span>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t pt-6">
          <h2 className="text-sm font-medium text-muted-foreground">{t.stepsTitle}</h2>
          <ol className="grid grid-cols-3 gap-4">
            {t.steps.map((step, index) => {
              const Icon = STEP_ICONS[index] ?? FileTextIcon;
              return (
                <li key={step.title} className="flex flex-col items-start gap-2 text-sm">
                  <span className="flex size-10 items-center justify-center rounded-lg bg-neutral-bg text-primary">
                    <Icon aria-hidden className="size-5" />
                  </span>
                  <span className="font-medium">
                    {/* The list already numbers the steps for screen readers. */}
                    <span aria-hidden>{index + 1}. </span>
                    {step.title}
                  </span>
                  <span className="text-muted-foreground">{step.text}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </div>
  );
}
