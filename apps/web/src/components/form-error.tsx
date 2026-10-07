import { CircleAlertIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * The one error message of a form, shown above its submit button. It has an icon as well as
 * the red color, because color must not be the only sign of an error (WCAG 1.4.1).
 */
export function FormError({ children }: { children: ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-lg border border-danger-border bg-danger-bg p-3 text-sm text-danger"
    >
      <CircleAlertIcon aria-hidden className="size-5 shrink-0" />
      <span>{children}</span>
    </p>
  );
}
