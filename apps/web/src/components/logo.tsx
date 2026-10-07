import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const VARIANTS = {
  // On light backgrounds.
  default: { mark: "bg-primary", eye: "bg-primary-foreground" },
  // On the dark brand panel.
  panel: { mark: "bg-brand-panel-muted", eye: "bg-brand-panel" },
};

/**
 * The mark and the name. The mark is a squinting eye: the "squint test" of visual design,
 * where you squint at a page to see what stands out, gave Squint its name.
 */
export function Logo({
  variant = "default",
  className,
}: {
  variant?: keyof typeof VARIANTS;
  className?: string;
}) {
  const { mark, eye } = VARIANTS[variant];
  return (
    <span className={cn("flex items-center gap-3 text-xl font-semibold", className)}>
      <span aria-hidden className={cn("flex size-8 items-center justify-center rounded-lg", mark)}>
        <span className={cn("flex h-1.5 w-5 items-center justify-center rounded-[50%]", eye)}>
          <span className={cn("size-1 rounded-full", mark)} />
        </span>
      </span>
      {messages.appName}
    </span>
  );
}
