"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { useState, type ComponentProps } from "react";
import { Input } from "@/components/ui/input";
import { messages } from "@/lib/messages";
import { cn } from "@/lib/utils";

const t = messages.auth;

// Showing the password helps catch typing mistakes; it is set in monospace.
export function PasswordInput({
  id,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "type"> & { id: string }) {
  const [visible, setVisible] = useState(false);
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
        // Keeps the focus in the field.
        onMouseDown={(event) => event.preventDefault()}
        // A 44 px target with the visible 36 px square inside it.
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
