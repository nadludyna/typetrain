import { describe, expect, it } from "vitest";
import { T, useLang } from "./texts.svelte";

describe("texts", () => {
  it("picks the form for a number by the language's rules", () => {
    useLang("en");
    const word = (n: number) => T.letter.missed(n);
    expect([1, 2, 5].map(word)).toEqual(["1 mistake", "2 mistakes", "5 mistakes"]);
    useLang("pl");
    expect([1, 2, 5, 22].map(word)).toEqual(["1 błąd", "2 błędy", "5 błędów", "22 błędy"]);
    useLang("ru");
    expect([1, 3, 5, 21].map(word)).toEqual(["1 ошибка", "3 ошибки", "5 ошибок", "21 ошибка"]);
    useLang("en");
  });

  it("fills the gaps, with letters in capitals", () => {
    useLang("en");
    expect(T.letter.by("lm")).toBe("Left middle finger");
    // a screen reader has the finger of a new letter by this line alone, so it says what "right middle" is
    useLang("pl");
    expect(T.letter.by("rm")).toBe("Palec: prawy środkowy");
    useLang("ru");
    expect(T.letter.by("rm")).toBe("Палец: правый средний");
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

  it("puts every count in its own form, the rounds of Learn's finish too", () => {
    useLang("en");
    expect(T.finish.took(1, 1, 38)).toBe("1 day · 1 round · 38 wpm");
    useLang("ru");
    expect(T.finish.took(21, 21, 38)).toBe("21 день · 21 раунд · 38 сл/мин");
    expect(T.finish.took(3, 22, 38)).toBe("3 дня · 22 раунда · 38 сл/мин");
    useLang("pl");
    expect(T.finish.took(5, 22, 38)).toBe("5 dni · 22 rundy · 38 sł./min");
    useLang("en");
  });
});
