"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import type { CaptureView } from "@/lib/audits";
import { messages } from "@/lib/messages";
import { deviceOf, type ReportItem } from "@/lib/report";
import {
  boxesByViewport,
  boxStyle,
  pickViewport,
  type ViewportBoxes,
} from "@/lib/screenshot-boxes";
import { cn } from "@/lib/utils";

const t = messages.auditPage.viewer;
const devices = messages.dashboard.devices;

const BOX_COLORS = {
  1: "border-danger-border bg-danger-border/15",
  2: "border-warning-border bg-warning-border/15",
  3: "border-neutral-border bg-neutral-border/15",
};

function statusText(item: ReportItem | null, boxes: ViewportBoxes | undefined): string {
  if (!item) return t.pick;
  if (!boxes) return t.notHere;
  if (boxes.visible.length > 0) return t.marked(boxes.visible.length);
  if (boxes.page > 0) return t.page;
  if (boxes.below > 0) return t.below;
  if (boxes.hidden > 0) return t.hidden;
  return t.notHere;
}

// A full-page screenshot with the selected problem's elements marked. Boxes are placed
// in percent of the image, so they stay correct at any width.
export function ScreenshotViewer({
  captures,
  item,
  frameClassName,
}: {
  captures: CaptureView[];
  item: ReportItem | null;
  frameClassName: string;
}) {
  const byViewport = useMemo(
    () => boxesByViewport(item?.elements ?? [], captures),
    [item, captures],
  );
  // A click always wins; for another problem, the viewer moves to a device where it is visible.
  const itemKey = item?.key ?? null;
  const [chosen, setChosen] = useState<{ viewport: number; itemKey: string | null } | null>(null);
  const viewport =
    chosen !== null && chosen.itemKey === itemKey
      ? chosen.viewport
      : pickViewport(
          chosen?.viewport ?? null,
          byViewport,
          captures.map((capture) => capture.viewportWidth),
        );
  const capture = captures.find((c) => c.viewportWidth === viewport);
  const boxes = viewport === null ? undefined : byViewport.get(viewport);
  const device = capture ? devices[deviceOf(capture.viewportWidth)] : "";

  const frameRef = useRef<HTMLDivElement>(null);
  const firstBoxRef = useRef<HTMLSpanElement>(null);

  // Scrolls the frame (not the page) to the first marked element.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const box = firstBoxRef.current;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    frame.scrollTo({
      top: box ? Math.max(0, box.offsetTop - frame.clientHeight / 2) : 0,
      behavior: reduceMotion ? "auto" : "smooth",
    });
  }, [itemKey, viewport]);

  if (captures.length === 0) return null;

  return (
    <div className="flex min-w-0 flex-col overflow-hidden rounded-xl border">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted px-4 py-3">
        <div
          role="group"
          aria-label={t.device}
          className="inline-flex gap-1 rounded-lg bg-skeleton-muted p-1"
        >
          {captures.map((c) => {
            const active = c.viewportWidth === viewport;
            const count = byViewport.get(c.viewportWidth)?.visible.length ?? 0;
            return (
              <button
                key={c.viewportWidth}
                type="button"
                aria-pressed={active}
                onClick={() => setChosen({ viewport: c.viewportWidth, itemKey })}
                // 44 px on phones, 36 px from 640 px up.
                className={cn(
                  "inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium focus-visible:outline-2 focus-visible:-outline-offset-2 sm:h-9",
                  active
                    ? "bg-card text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {devices[deviceOf(c.viewportWidth)]}
                {count > 0 && (
                  <span className="text-xs text-muted-foreground tabular-nums">{count}</span>
                )}
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className="text-sm text-muted-foreground">
          {statusText(item, boxes)}
        </p>
      </div>
      {capture && (
        // Focusable, so the screenshot can be scrolled with the keyboard.
        <div
          ref={frameRef}
          tabIndex={0}
          aria-label={t.scrollArea(device)}
          className={cn(
            "overflow-y-auto focus-visible:outline-2 focus-visible:-outline-offset-2",
            frameClassName,
          )}
        >
          {/* Proportions come from the stored capture size, not from the image. */}
          <div
            key={capture.viewportWidth}
            className="relative"
            style={{ aspectRatio: `${capture.viewportWidth} / ${capture.capturedHeight}` }}
          >
            {/* unoptimized: served by an access-checked route. */}
            <Image
              src={capture.screenshotUrl}
              alt={t.alt(device)}
              width={capture.viewportWidth}
              height={capture.capturedHeight}
              unoptimized
              className="absolute inset-0 size-full"
            />
            {item &&
              boxes?.visible.map((bbox, index) => (
                <span
                  key={index}
                  ref={index === 0 ? firstBoxRef : undefined}
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-sm border-2",
                    BOX_COLORS[item.priority],
                  )}
                  style={boxStyle(bbox, capture)}
                />
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
