import { describe, expect, it } from "vitest";
import { T } from "./texts";

describe("texts", () => {
  it("fills the gaps, with letters in capitals", () => {
    expect(T.aim.by("a", "lm")).toBe("A, left middle finger");
    expect(T.aim.by("a", "lp")).toBe("A, left pinky");
    expect(T.aim.done("a")).toBe("You've learned the letter A");
  });
});
