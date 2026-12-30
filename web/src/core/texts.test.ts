import { describe, expect, it } from "vitest";
import { T, useLang } from "./texts.svelte";

describe("texts", () => {
  it("fills the gaps, with letters in capitals", () => {
    useLang("en");
    expect(T.letter.by("lm")).toBe("Left middle finger");
    // a screen reader has the finger of a new letter by this line alone, so it says what "right middle" is
    useLang("pl");
    expect(T.letter.by("rm")).toBe("Prawy środkowy palec");
    useLang("ru");
    expect(T.letter.by("rm")).toBe("Правый средний палец");
    expect(T.letter.by("rp")).toBe("Правый мизинец");
    useLang("en");
  });

  it("keeps a short word off the end of a line", () => {
    const shown = (s: string) => s.replaceAll("\u00a0", "_");
    useLang("pl");
    expect(shown(T.basics.how.hands)).toBe("Wskazujące na_wypustkach F_i_J");
    useLang("ru");
    expect(shown(T.basics.how.hands)).toBe("Указательные на_бугорках F_и_J");
    useLang("en");
  });
});
