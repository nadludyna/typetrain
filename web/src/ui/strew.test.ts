import { describe, expect, it } from "vitest";
import { covers, FIELD, strew, type Thing } from "./strew";

const at = (x: number, y: number): Thing => ({
  x,
  y,
  kind: "dot",
  size: 1,
  label: "",
  width: 0,
  reach: 10,
  opacity: 0.2,
  tilt: 0,
});

describe("strew", () => {
  it("lays the same things for the same seed, and no two touching", () => {
    const things = strew(22, 150);
    expect(strew(22, 150)).toEqual(things);
    expect(things.length).toBeGreaterThan(60);
    for (const a of things) {
      for (const b of things) {
        if (a !== b) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(a.reach + b.reach);
      }
    }
  });
});

describe("covers", () => {
  const frame = [{ left: 400, top: 200, right: 1500, bottom: 900 }];

  it("leaves out a thing that touches a box, with the room kept clear round it", () => {
    const window = { width: FIELD.width, height: FIELD.height };
    expect(covers(at(960, 540), frame, window, 0)).toBe(true);
    expect(covers(at(200, 540), frame, window, 0)).toBe(false);
    expect(covers(at(385, 540), frame, window, 0)).toBe(false);
    expect(covers(at(385, 540), frame, window, 12)).toBe(true);
  });

  it("finds a thing where the field puts it in a window of another shape", () => {
    // a window half as wide: the field covers its height, and its middle stays in the middle
    const window = { width: 960, height: 1080 };
    expect(covers(at(960, 540), [{ left: 470, top: 530, right: 490, bottom: 550 }], window, 0)).toBe(true);
    expect(covers(at(480, 540), [{ left: 470, top: 530, right: 490, bottom: 550 }], window, 0)).toBe(false);
  });
});
