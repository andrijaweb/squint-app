import { cn } from "@/lib/utils";

export function Avatar({ initials, className }: { initials: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-panel-muted text-sm font-semibold text-brand-panel",
        className,
      )}
    >
      {initials}
    </span>
  );
}
