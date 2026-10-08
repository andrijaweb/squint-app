import { describe, expect, it } from "vitest";
import { boxesByViewport, boxStyle, pickViewport, placeBox } from "./screenshot-boxes";

const desktop = { viewportWidth: 1440, pageHeight: 3435, capturedHeight: 3435 };
// A long page whose capture stopped at 8192 px.
const longPage = { viewportWidth: 1440, pageHeight: 20000, capturedHeight: 8192 };

describe("placeBox", () => {
  it("shows an element inside the capture", () => {
    expect(placeBox({ x: 595, y: 532, width: 10, height: 10 }, desktop)).toEqual({
      kind: "visible",
      bbox: { x: 595, y: 532, width: 10, height: 10 },
    });
  });

  it("treats a missing position as the whole page", () => {
    expect(placeBox(null, desktop)).toEqual({ kind: "page" });
  });

  it("treats the <html> element as the whole page", () => {
    expect(placeBox({ x: 0, y: 0, width: 1440, height: 3435 }, desktop)).toEqual({ kind: "page" });
  });

  it("does not draw an element without size", () => {
    expect(placeBox({ x: 120, y: 0, width: 0, height: 0 }, desktop)).toEqual({ kind: "hidden" });
  });

  it("does not draw an element moved off the page", () => {
    expect(placeBox({ x: -9999, y: 10, width: 100, height: 20 }, desktop)).toEqual({
      kind: "hidden",
    });
  });

  it("reports an element below the captured part of a long page", () => {
    expect(placeBox({ x: 100, y: 9000, width: 100, height: 20 }, longPage)).toEqual({
      kind: "below",
    });
  });

  it("clips an element that crosses the edges of the capture", () => {
    expect(placeBox({ x: 1400, y: 8180, width: 100, height: 40 }, longPage)).toEqual({
      kind: "visible",
      bbox: { x: 1400, y: 8180, width: 40, height: 12 },
    });
  });
});

describe("boxesByViewport", () => {
  const phone = { viewportWidth: 390, pageHeight: 3403, capturedHeight: 3403 };

  it("collects the boxes per viewport and counts the ones it cannot draw", () => {
    const result = boxesByViewport(
      [
        {
          boxes: [
            { viewport: 1440, bbox: { x: 595, y: 532, width: 10, height: 10 } },
            { viewport: 390, bbox: { x: 0, y: 0, width: 0, height: 0 } },
          ],
        },
        { boxes: [{ viewport: 1440, bbox: null }] },
      ],
      [desktop, phone],
    );
    expect(result.get(1440)).toEqual({
      visible: [{ x: 595, y: 532, width: 10, height: 10 }],
      hidden: 0,
      below: 0,
      page: 1,
    });
    expect(result.get(390)).toEqual({ visible: [], hidden: 1, below: 0, page: 0 });
  });

  it("orders the visible boxes from the top of the page", () => {
    const result = boxesByViewport(
      [
        { boxes: [{ viewport: 390, bbox: { x: 10, y: 3000, width: 20, height: 20 } }] },
        { boxes: [{ viewport: 390, bbox: { x: 200, y: 40, width: 20, height: 20 } }] },
        { boxes: [{ viewport: 390, bbox: { x: 20, y: 40, width: 20, height: 20 } }] },
      ],
      [phone],
    );
    expect(result.get(390)?.visible.map((box) => [box.x, box.y])).toEqual([
      [20, 40],
      [200, 40],
      [10, 3000],
    ]);
  });

  it("ignores a viewport without a capture", () => {
    const result = boxesByViewport(
      [{ boxes: [{ viewport: 768, bbox: { x: 1, y: 1, width: 1, height: 1 } }] }],
      [desktop],
    );
    expect([...result.keys()]).toEqual([1440]);
  });
});

describe("pickViewport", () => {
  const boxes = (visible: number) => ({
    visible: Array.from({ length: visible }, () => ({ x: 0, y: 0, width: 1, height: 1 })),
    hidden: 0,
    below: 0,
    page: 0,
  });
  const widths = [1440, 768, 390];
  const onlyPhone = new Map([
    [1440, boxes(0)],
    [768, boxes(0)],
    [390, boxes(2)],
  ]);

  it("keeps the user's choice when the problem is visible there", () => {
    const everywhere = new Map(widths.map((w) => [w, boxes(1)]));
    expect(pickViewport(768, everywhere, widths)).toBe(768);
  });

  it("moves to a viewport where the problem is visible", () => {
    expect(pickViewport(1440, onlyPhone, widths)).toBe(390);
    expect(pickViewport(null, onlyPhone, widths)).toBe(390);
  });

  it("keeps the choice when the problem is visible nowhere", () => {
    const nowhere = new Map(widths.map((w) => [w, boxes(0)]));
    expect(pickViewport(768, nowhere, widths)).toBe(768);
    expect(pickViewport(null, nowhere, widths)).toBe(1440);
  });

  it("has nothing to show without captures", () => {
    expect(pickViewport(null, new Map(), [])).toBeNull();
  });
});

describe("boxStyle", () => {
  it("places the box by its centre, in percent, with a minimum size", () => {
    expect(boxStyle({ x: 595, y: 532, width: 10, height: 10 }, desktop)).toEqual({
      left: "41.67%",
      top: "15.63%",
      width: "max(0.69%, 16px)",
      height: "max(0.29%, 16px)",
    });
  });
});
