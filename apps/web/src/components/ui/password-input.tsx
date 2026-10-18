"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.auth;

/**
 * A password field with a button that shows or hides the password, so typing mistakes can
 * be caught (Nielsen's H5, error prevention). A visible password is set in monospace, where
 * l, 1 and I are easy to tell apart.
 */
export function PasswordInput({
  id,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "type"> & { id: string }) {
  const [visible, setVisible] = useState(false);
  // The label says what the button does next; with a changing label, aria-pressed would
  // announce the state twice.
  const label = visible ? t.hidePassword : t.showPassword;

  return (
    <div className="relative">
      <Input
        id={id}
        type={visible ? "text" : "password"}
        className={cn("pr-12", visible && "font-mono", className)}
        {...props}
      />
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-controls={id}
        onClick={() => setVisible((value) => !value)}
        // Keeps the focus (and the caret) in the field when the button is clicked.
        onMouseDown={(event) => event.preventDefault()}
        // The button stays 44 × 44 px (the touch-target rule) but is invisible: as tall as
        // the field, its hover background would cover the field's border. The background
        // and the focus outline are drawn on a 36 px square inside it, 4 px from the
        // field's edge, so the outline-none here only moves the outline, it does not hide it.
        className="group absolute top-0 right-0 flex size-11 items-center justify-center text-muted-foreground focus-visible:outline-none"
      >
        <span className="flex size-9 items-center justify-center rounded-sm transition-colors group-hover:bg-muted group-hover:text-foreground group-focus-visible:outline-2 group-focus-visible:-outline-offset-2">
          {visible ? (
            <EyeOffIcon aria-hidden className="size-5" />
          ) : (
            <EyeIcon aria-hidden className="size-5" />
          )}
        </span>
      </button>
    </div>
  );
}
