import { describe, expect, it } from "vitest";
import { edgeZoom, type Size, zoomer } from "./fit";

/** page is content at full scale (its size at a zoom: a line may wrap at one zoom and not at another) under a
 * zoomer, as fit runs it: settle measures it at the zoom set last, a frame each, until the zoom stays, and returns
 * that zoom. */
function page(size: (zoom: number) => Size) {
  const fit = zoomer(1.35);
  let zoom = 1;
  return {
    settle(room: Size) {
      const zooms: number[] = [];
      for (let frame = 0; frame < 50; frame++) {
        const full = size(zoom);
        const z = fit.next({ width: full.width * zoom, height: full.height * zoom }, room);
        if (z === null) return zoom;
        zoom = z;
        zooms.push(z);
      }
      throw new Error(`no settled zoom: ${zooms.slice(-6).join(", ")}`);
    },
  };
}

const still = () => ({ width: 1136, height: 635 });
// a browser sets each letter on whole pixels: at 1.01 and up a label no longer fits its line and takes two
const wraps = (zoom: number) => ({ width: 1136, height: zoom >= 1.01 ? 655 : 635 });

const room = { width: 1302, height: 654 };

describe("zoomer", () => {
  it("scales the content to its room", () => {
    const zoom = page(still).settle(room);
    expect(zoom).toBeCloseTo(654 / 635, 2);
    expect(635 * zoom).toBeLessThanOrEqual(654);
  });

  it("settles when a line wraps at a larger zoom only, so the content is taller there", () => {
    const zoom = page(wraps).settle(room);
    expect(wraps(zoom).height * zoom).toBeLessThanOrEqual(654);
  });

  it("shrinks however little the room shrinks", () => {
    const p = page(still);
    p.settle(room);
    const smaller = { width: room.width, height: room.height - 2 };
    expect(635 * p.settle(smaller)).toBeLessThanOrEqual(smaller.height);
  });

  it("grows again when the room grows", () => {
    const p = page(wraps);
    p.settle(room);
    const taller = { width: room.width, height: 760 };
    const zoom = p.settle(taller);
    expect(zoom).toBeGreaterThan(1.1);
    expect(wraps(zoom).height * zoom).toBeLessThanOrEqual(taller.height);
  });

  it("keeps to the room's width and to its largest zoom", () => {
    const narrow = page(() => ({ width: 1136, height: 300 })).settle({ width: 900, height: 654 });
    expect(1136 * narrow).toBeLessThanOrEqual(900);
    expect(page(() => ({ width: 500, height: 300 })).settle({ width: 1900, height: 1000 })).toBe(1.35);
  });
});

describe("edgeZoom", () => {
  it("a dialog shrinks in a small window and never grows", () => {
    expect(edgeZoom({ width: 911, height: 439 }, false)).toBeCloseTo(439 / 650);
    expect(edgeZoom({ width: 1920, height: 1080 }, false)).toBe(1);
  });
  it("the header and the footer follow the window up to their most", () => {
    expect(edgeZoom({ width: 1440, height: 720 }, true)).toBe(1);
    expect(edgeZoom({ width: 2560, height: 1440 }, true)).toBe(1.35);
    expect(edgeZoom({ width: 1366, height: 650 }, true)).toBeCloseTo(650 / 720);
  });
  it("the browser's zoom leaves them the same size on the screen", () => {
    // a 1920×950 window: zoomed, it is smaller in the page's pixels and each pixel is bigger by as much
    const onScreen = (zoom: number) => edgeZoom({ width: 1920 / zoom, height: 950 / zoom }, true) * zoom;
    for (const zoom of [1.1, 1.25, 1.5, 1.75, 2]) expect(onScreen(zoom)).toBeCloseTo(onScreen(1));
  });
});
