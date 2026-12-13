import type { Bbox } from "@squint/shared";
import type { ElementBox } from "./report";

export interface CaptureSize {
  viewportWidth: number;
  pageHeight: number;
  capturedHeight: number;
}

// Where a problem's element can be shown: visible, hidden (no size or off the page),
// below the captured part, or the whole page.
export type Placement =
  { kind: "visible"; bbox: Bbox } | { kind: "hidden" } | { kind: "below" } | { kind: "page" };

export function placeBox(bbox: Bbox | null, capture: CaptureSize): Placement {
  if (!bbox) return { kind: "page" };
  // The element is the page itself.
  if (bbox.width >= capture.viewportWidth * 0.95 && bbox.height >= capture.pageHeight * 0.9) {
    return { kind: "page" };
  }
  if (bbox.width <= 0 || bbox.height <= 0) return { kind: "hidden" };

  const left = Math.max(0, bbox.x);
  const right = Math.min(capture.viewportWidth, bbox.x + bbox.width);
  if (right <= left) return { kind: "hidden" };

  const top = Math.max(0, bbox.y);
  const bottom = Math.min(capture.capturedHeight, bbox.y + bbox.height);
  if (top >= capture.capturedHeight) return { kind: "below" };
  if (bottom <= top) return { kind: "hidden" };

  return { kind: "visible", bbox: { x: left, y: top, width: right - left, height: bottom - top } };
}

export interface ViewportBoxes {
  visible: Bbox[];
  hidden: number;
  below: number;
  page: number;
}

export function boxesByViewport(
  elements: { boxes: ElementBox[] }[],
  captures: (CaptureSize & { viewportWidth: number })[],
): Map<number, ViewportBoxes> {
  const result = new Map<number, ViewportBoxes>();
  for (const capture of captures) {
    result.set(capture.viewportWidth, { visible: [], hidden: 0, below: 0, page: 0 });
  }
  for (const element of elements) {
    for (const box of element.boxes) {
      const capture = captures.find((c) => c.viewportWidth === box.viewport);
      const entry = result.get(box.viewport);
      if (!capture || !entry) continue;
      const placement = placeBox(box.bbox, capture);
      if (placement.kind === "visible") entry.visible.push(placement.bbox);
      else entry[placement.kind] += 1;
    }
  }
  // Top to bottom, so the viewer scrolls to the highest element first.
  for (const entry of result.values()) entry.visible.sort((a, b) => a.y - b.y || a.x - b.x);
  return result;
}

// The chosen viewport if the problem is visible there, else the widest one where it is.
export function pickViewport(
  chosen: number | null,
  byViewport: Map<number, ViewportBoxes>,
  widths: number[],
): number | null {
  const hasBoxes = (width: number) => (byViewport.get(width)?.visible.length ?? 0) > 0;
  if (chosen !== null && widths.includes(chosen) && hasBoxes(chosen)) return chosen;
  const visible = widths.find(hasBoxes);
  if (visible !== undefined) return visible;
  if (chosen !== null && widths.includes(chosen)) return chosen;
  return widths[0] ?? null;
}

// Minimum box size in screen pixels, so tiny elements stay visible.
export const MIN_BOX_PX = 16;

const percent = (value: number) => `${Math.round(value * 10000) / 100}%`;

// Position in percent of the image, so it stays correct at any displayed width.
export function boxStyle(bbox: Bbox, capture: CaptureSize) {
  return {
    left: percent((bbox.x + bbox.width / 2) / capture.viewportWidth),
    top: percent((bbox.y + bbox.height / 2) / capture.capturedHeight),
    width: `max(${percent(bbox.width / capture.viewportWidth)}, ${MIN_BOX_PX}px)`,
    height: `max(${percent(bbox.height / capture.capturedHeight)}, ${MIN_BOX_PX}px)`,
  };
}
