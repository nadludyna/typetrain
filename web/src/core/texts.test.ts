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
    useLang("en");
    expect(shown(T.toLearn.why(20, 80))).toBe("20 wpm, 80% accuracy");
    useLang("pl");
    expect(shown(T.basics.how.hands)).toBe("Wskazujące na_wypustkach F_i_J");
    useLang("ru");
    expect(shown(T.basics.how.hands)).toBe("Указательные на_бугорках F_и_J");
    useLang("en");
  });

  it("puts every count in its own form", () => {
    useLang("en");
    expect(T.finish.took(1, 1, 38)).toBe("1 day · 1 round · 38 wpm");
    expect(T.finish.took(2, 5, 38)).toBe("2 days · 5 rounds · 38 wpm");
    useLang("ru");
    expect(T.finish.took(21, 21, 38)).toBe("21 день · 21 раунд · 38 сл/мин");
    expect(T.finish.took(3, 22, 38)).toBe("3 дня · 22 раунда · 38 сл/мин");
    expect(T.finish.took(5, 11, 38)).toBe("5 дней · 11 раундов · 38 сл/мин");
    useLang("pl");
    expect(T.finish.took(5, 22, 38)).toBe("5 dni · 22 rundy · 38 sł./min");
    expect(T.finish.took(1, 5, 38)).toBe("1 dzień · 5 rund · 38 sł./min");
    useLang("en");
  });
});
