import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const VARIANTS = {
  default: { mark: "fill-primary", eyes: "fill-primary-foreground stroke-primary-foreground" },
  panel: { mark: "fill-brand-panel-muted", eyes: "fill-brand-panel stroke-brand-panel" },
};

// The mark is a pair of squinting eyes, after the "squint test" of visual design.
export function Logo({
  variant = "default",
  className,
}: {
  variant?: keyof typeof VARIANTS;
  className?: string;
}) {
  const { mark, eyes } = VARIANTS[variant];
  return (
    <span className={cn("flex items-center gap-3 text-xl font-semibold", className)}>
      <svg aria-hidden viewBox="0 0 32 32" className="size-8 shrink-0">
        <rect width="32" height="32" rx="8" className={mark} />
        <g className={eyes}>
          <path d="M6.5 15h8M17.5 15h8" strokeWidth="2" strokeLinecap="round" />
          <path d="M7.5 15h6a3 3 0 0 1-6 0ZM18.5 15h6a3 3 0 0 1-6 0Z" strokeWidth="0" />
        </g>
      </svg>
      {messages.appName}
    </span>
  );
}
