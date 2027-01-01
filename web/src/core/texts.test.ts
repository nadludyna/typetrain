import { describe, expect, it } from "vitest";
import { T } from "./texts";

describe("texts", () => {
  it("fills the gaps, with letters in capitals", () => {
    expect(T.aim.by("a", "lm")).toBe("A, left middle finger");
    expect(T.aim.by("a", "lp")).toBe("A, left pinky");
    expect(T.result.pairs(["nd", "on"])).toBe("More words with ND and ON: you are slower there");
  });

  it("says why a pair came back: it went wrong, or it was slow", () => {
    expect(T.result.again({ target: "as", misses: 3, seen: 5, slow: false }, 2, 2)).toBe(
      "AS went wrong in 3 of 5 words before, now 2 of 2 are right",
    );
    expect(T.result.again({ target: "as", misses: 0, seen: 5, slow: true }, 1, 2)).toBe(
      "AS was slow before, now 1 of 2 words with it are right",
    );
  });
});
