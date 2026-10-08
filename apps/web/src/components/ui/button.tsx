import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

// Restyled for the design system (docs/design-system.md): 44 px targets, spacing from the
// scale, a solid focus outline. `outline-none` is avoided on purpose: in Tailwind 4 it sets
// the outline style to none, which would also hide the focus outline.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-transparent font-medium whitespace-nowrap transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 disabled:pointer-events-none disabled:opacity-50 aria-busy:cursor-progress [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-5",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground hover:bg-primary-hover aria-busy:bg-primary-hover",
        outline: "border-border bg-background text-foreground hover:bg-muted",
        // On the dark brand surface, where the evergreen button and focus outline would
        // disappear: sage with evergreen text (9:1), and a sage focus outline.
        onBrand:
          "bg-brand-panel-muted text-brand-panel hover:bg-brand-panel-muted/85 focus-visible:outline-brand-panel-muted aria-busy:bg-brand-panel-muted/85",
      },
      size: {
        // 44 px: Squint's touch-target rule.
        default: "h-11 px-4 text-base",
        // 36 px, below the touch-target minimum: only for controls that phones never show.
        sm: "h-9 px-3 text-sm [&_svg:not([class*='size-'])]:size-4",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
