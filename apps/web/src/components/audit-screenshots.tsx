import { TriangleAlertIcon } from "lucide-react";
import Image from "next/image";
import type { CaptureView } from "@/lib/audits";
import { messages } from "@/lib/messages";

const t = messages.screenshots;

const deviceName = (width: number) =>
  width >= 1200 ? t.devices.desktop : width >= 700 ? t.devices.tablet : t.devices.mobile;

/** Full-page screenshots of every captured viewport, with the warnings noted during capture. */
export function AuditScreenshots({ captures }: { captures: CaptureView[] }) {
  return (
    <section aria-labelledby="screenshots" className="grid gap-4">
      <h2 id="screenshots" className="text-lg font-medium">
        {t.title}
      </h2>
      <div className="grid gap-6 md:grid-cols-3">
        {captures.map((capture) => (
          <figure key={capture.viewportWidth} className="grid content-start gap-2">
            {/* Label and link wrap as whole units when the column is narrow. */}
            <figcaption className="flex flex-wrap items-baseline justify-between gap-x-2 text-sm">
              <span className="font-medium whitespace-nowrap">
                {deviceName(capture.viewportWidth)} · {capture.viewportWidth} px
              </span>
              <a
                href={capture.screenshotUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center whitespace-nowrap text-muted-foreground underline underline-offset-4"
              >
                {t.openFull}
              </a>
            </figcaption>
            {/* Tall pages scroll inside the frame instead of stretching the whole layout. */}
            <div className="max-h-96 overflow-y-auto rounded-lg border">
              {/* unoptimized: the image is served by an access-checked API route, not a static asset. */}
              <Image
                src={capture.screenshotUrl}
                alt={t.alt(capture.viewportWidth)}
                width={capture.viewportWidth}
                height={capture.capturedHeight}
                unoptimized
                className="h-auto w-full"
              />
            </div>
            {capture.warnings.length > 0 && (
              <ul className="grid gap-1 text-sm text-muted-foreground">
                {capture.warnings.map((warning) => (
                  <li key={warning} className="flex gap-2">
                    <TriangleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
                    {t.warnings[warning]}
                  </li>
                ))}
              </ul>
            )}
          </figure>
        ))}
      </div>
    </section>
  );
}
