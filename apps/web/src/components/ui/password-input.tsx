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
        className="absolute top-0 right-0 flex size-11 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2"
      >
        {visible ? (
          <EyeOffIcon aria-hidden className="size-5" />
        ) : (
          <EyeIcon aria-hidden className="size-5" />
        )}
      </button>
    </div>
  );
}
