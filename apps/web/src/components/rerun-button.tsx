"use client";

import { LoaderCircleIcon, RotateCwIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { messages } from "@/lib/messages";
import { startAudit } from "@/lib/start-audit";

/** Starts a new audit of the same address and opens it ("run again", "try again"). */
export function RerunButton({
  url,
  label,
  variant,
}: {
  url: string;
  label: string;
  variant: "default" | "outline";
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run() {
    if (pending) return;
    setPending(true);
    setFailed(false);
    const result = await startAudit(url);
    if (result.ok) {
      // Stays pending while the new audit page loads.
      router.push(`/audits/${result.id}`);
      return;
    }
    setPending(false);
    setFailed(true);
  }

  return (
    <div className="flex flex-col gap-2">
      <Button type="button" variant={variant} aria-busy={pending} onClick={() => void run()}>
        {pending ? (
          <LoaderCircleIcon aria-hidden className="animate-spin motion-reduce:animate-none" />
        ) : (
          <RotateCwIcon aria-hidden />
        )}
        {pending ? messages.auditPage.rerunPending : label}
      </Button>
      {failed && (
        <p role="alert" className="text-sm text-danger">
          {messages.audit.submitFailed}
        </p>
      )}
    </div>
  );
}
