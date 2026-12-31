import { describe, expect, it } from "vitest";
import { T, useLang } from "./texts.svelte";

describe("texts", () => {
  it("fills the gaps, with letters in capitals", () => {
    useLang("en");
    expect(T.aim.by("a", "lm")).toBe("A, left middle finger");
    expect(T.aim.by("a", "lp")).toBe("A, left pinky");
    useLang("pl");
    expect(T.aim.by("a", "rm")).toBe("A, prawy środkowy palec");
    useLang("ru");
    expect(T.aim.by("a", "rm")).toBe("A, правый средний палец");
    expect(T.aim.by("a", "rp")).toBe("A, правый мизинец");
    useLang("en");
  });

  it("keeps a short word off the end of a line", () => {
    const shown = (s: string) => s.replaceAll("\u00a0", "_");
    useLang("pl");
    expect(shown(T.basics.how.hands)).toBe("Połóż palce wskazujące na_F_i_J");
    useLang("ru");
    expect(shown(T.basics.how.hands)).toBe("Поставь указательные пальцы на_F_и_J");
    useLang("en");
  });
});
