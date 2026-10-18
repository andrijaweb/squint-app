import type { Bbox } from "@squint/shared";
import type { ElementBox } from "./report";

/** The part of a capture the boxes are drawn against. */
export interface CaptureSize {
  viewportWidth: number;
  pageHeight: number;
  capturedHeight: number;
}

/**
 * Where an element of a problem can be shown on a screenshot:
 * - visible: inside the captured image, with its box clipped to the image;
 * - hidden: no size, or entirely outside the page's width (e.g. a skip link moved off
 *   screen), so there is nothing to point at;
 * - below: under the captured part of a long page (the capture stops at a maximum height);
 * - page: the problem concerns the whole page (no element, or the element is the page,
 *   such as <html> without a lang attribute).
 */
export type Placement =
  { kind: "visible"; bbox: Bbox } | { kind: "hidden" } | { kind: "below" } | { kind: "page" };

export function placeBox(bbox: Bbox | null, capture: CaptureSize): Placement {
  if (!bbox) return { kind: "page" };
  // The page itself: as wide as the viewport and (almost) as tall as the whole page.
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

/** What one viewport shows for a problem: the boxes to draw and why others are missing. */
export interface ViewportBoxes {
  visible: Bbox[];
  hidden: number;
  below: number;
  page: number;
}

/** The boxes of all elements of a problem, per captured viewport. */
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
  // Top to bottom, so the viewer scrolls to the highest marked element first.
  for (const entry of result.values()) entry.visible.sort((a, b) => a.y - b.y || a.x - b.x);
  return result;
}

/**
 * The viewport to show: the one the user chose if the problem is visible there, else the
 * widest viewport where it is visible, else the user's choice (or the widest) with a note.
 */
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

/** Smallest size, in screen pixels, a box is drawn at, so tiny elements stay visible. */
export const MIN_BOX_PX = 16;

const percent = (value: number) => `${Math.round(value * 10000) / 100}%`;

/**
 * The position of a box over the screenshot, in percent of the image, so it stays right at
 * any displayed width. The box is placed by its centre and grows to at least MIN_BOX_PX
 * around it.
 */
export function boxStyle(bbox: Bbox, capture: CaptureSize) {
  return {
    left: percent((bbox.x + bbox.width / 2) / capture.viewportWidth),
    top: percent((bbox.y + bbox.height / 2) / capture.capturedHeight),
    width: `max(${percent(bbox.width / capture.viewportWidth)}, ${MIN_BOX_PX}px)`,
    height: `max(${percent(bbox.height / capture.capturedHeight)}, ${MIN_BOX_PX}px)`,
  };
}
