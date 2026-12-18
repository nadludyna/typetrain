import { describe, expect, it } from "vitest";
import { ease } from "./motion";

describe("ease", () => {
  it("starts at 0 and ends at 1", () => {
    expect(ease(0)).toBeCloseTo(0, 5);
    expect(ease(1)).toBeCloseTo(1, 5);
  });
  it("follows cubic-bezier(0.22, 1, 0.36, 1): fast out, soft landing", () => {
    // reference values solved by bisection from the curve's definition
    expect(ease(0.1)).toBeCloseTo(0.4011, 3);
    expect(ease(0.5)).toBeCloseTo(0.9614, 3);
    for (let t = 0; t < 1; t += 0.05) expect(ease(t + 0.05)).toBeGreaterThanOrEqual(ease(t));
  });
});
