import { describe, expect, it } from "vitest";
import { en } from "./texts/en";
import { pl } from "./texts/pl";
import { ru } from "./texts/ru";
import { T, useLang } from "./texts.svelte";

describe("texts", () => {
  it("has every English text in Polish and Russian", () => {
    for (const table of [pl, ru]) expect(Object.keys(table).sort()).toEqual(Object.keys(en).sort());
  });

  it("picks the form for a number by the language's rules", () => {
    useLang("en");
    expect([1, 2, 5].map(T.stats.all)).toEqual(["1 round in all", "2 rounds in all", "5 rounds in all"]);
    useLang("pl");
    expect([1, 2, 5, 22].map((n) => T.stats.all(n).split(" ")[2])).toEqual(["runda", "rundy", "rund", "rundy"]);
    useLang("ru");
    expect([1, 3, 5, 21].map((n) => T.stats.all(n).split(" ")[2])).toEqual(["раунд", "раунда", "раундов", "раунд"]);
    expect([1, 2, 5].map(T.stats.restarts)).toEqual(["сброшено 1 раз", "сброшено 2 раза", "сброшено 5 раз"]);
    useLang("en");
    expect([1, 3].map(T.stats.finished)).toEqual(["finished 1 time", "finished 3 times"]);
  });

  it("fills the gaps, with letters in capitals", () => {
    useLang("en");
    expect(T.letter.reach("up", "d")).toBe("Reach up from D.");
    expect(T.letter.by("lm")).toBe("Left middle finger");
    // the card of a new letter names the finger by this line alone, so it says what "right middle" is
    useLang("pl");
    expect(T.letter.by("rm")).toBe("Palec: prawy środkowy");
    useLang("ru");
    expect(T.letter.by("rm")).toBe("Палец: правый средний");
    useLang("en");
  });

  it("keeps a dash off the start of a line, and a word of one letter off its end", () => {
    const shown = (s: string) => s.replaceAll("\u00a0", "_");
    useLang("en");
    expect(shown(T.server)).toBe("The server is daydreaming_— try again in a moment.");
    useLang("pl");
    expect(shown(T.guide.practice)).toMatch(/cel_— klawisz pełny\. Spacja_— ustawienia\.$/);
    useLang("ru");
    expect(shown(T.guide.learn)).toBe(
      "Сначала точность: освой букву с_процентом на клавише_— откроется та, что с_пунктиром.",
    );
    expect(shown(T.welcome.step[0] ?? "")).toMatch(/^Указательные на F_и_J: /);
    useLang("en");
  });

  it("puts every count in its own form, the rounds of Learn's finish too", () => {
    useLang("en");
    expect(T.finish.took(1, 1, 38)).toBe("1 day · 1 round · 38 wpm");
    expect([1, 3].map(T.letter.presses)).toEqual(["press", "presses"]);
    useLang("ru");
    expect(T.finish.took(21, 21, 38)).toBe("21 день · 21 раунд · 38 сл/мин");
    expect(T.finish.took(3, 22, 38)).toBe("3 дня · 22 раунда · 38 сл/мин");
    expect([1, 3, 5].map(T.letter.presses)).toEqual(["нажатие", "нажатия", "нажатий"]);
    useLang("pl");
    expect(T.finish.took(5, 22, 38)).toBe("5 dni · 22 rundy · 38 sł./min");
    useLang("en");
  });
});
