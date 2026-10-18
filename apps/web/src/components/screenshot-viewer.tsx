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

// The box takes the color of the problem's priority, like the dots in the list.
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

/**
 * A full-page screenshot with the elements of the selected problem marked on it. Boxes are
 * placed in percent of the image (lib/screenshot-boxes.ts), so they stay right at any width;
 * the screenshot scrolls inside its own frame, never the page. Elements that cannot be drawn
 * (no size, below the captured part, the whole page) are explained instead.
 */
export function ScreenshotViewer({
  captures,
  item,
  frameClassName,
}: {
  captures: CaptureView[];
  item: ReportItem | null;
  /** Height limit of the scrolling frame, which differs between the side panel and a phone. */
  frameClassName: string;
}) {
  const byViewport = useMemo(
    () => boxesByViewport(item?.elements ?? [], captures),
    [item, captures],
  );
  // The device the user clicked, and for which problem. A click always wins for that problem;
  // when another problem is selected, the viewer moves to a device where it is visible
  // (pickViewport), preferring the one clicked last.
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

  // Brings the first marked element to the middle of the frame. The box is positioned by its
  // centre, so its offsetTop is that centre; scrollTo moves the frame only, not the page.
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
                // 44 px on phones, 36 px from 640 px up (like the status filter).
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
          {/* The boxes are placed in percent of this element, so its proportions come from the
              stored capture size, not from the image. While a new screenshot loads, the browser
              keeps showing the previous one with the previous proportions; boxes and scrolling
              measured then would be wrong. The key gives every device a fresh element. */}
          <div
            key={capture.viewportWidth}
            className="relative"
            style={{ aspectRatio: `${capture.viewportWidth} / ${capture.capturedHeight}` }}
          >
            {/* unoptimized: served by the access-checked file route, not a static asset. */}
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
                  // Boxes have no stable id; they are sorted from the top of the page.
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
