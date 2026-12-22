import { describe, expect, it } from "vitest";
import { en } from "./texts/en";
import { pl } from "./texts/pl";
import { ru } from "./texts/ru";
import { T, useLang } from "./texts.svelte";

describe("texts", () => {
  it("has every English text in Polish and Russian", () => {
    for (const table of [pl, ru]) expect(Object.keys(table).sort()).toEqual(Object.keys(en).sort());
  });

  it("gives Practice's settings, which stand in one row, names that differ in more than an ending", () => {
    const stem = (w = "") => w.toLowerCase().slice(0, 5);
    for (const t of [en, pl, ru]) {
      const names = [t["goal.label"], t["level.label"], t["round.label"], t["mistakes.label"]];
      expect(new Set(names.map(stem)).size, names.join(" · ")).toBe(names.length);
    }
  });

  it("picks the form for a number by the language's rules", () => {
    useLang("en");
    expect([1, 2, 5].map(T.footer.rounds)).toEqual(["round", "rounds", "rounds"]);
    useLang("pl");
    expect([1, 2, 5, 22].map(T.footer.rounds)).toEqual(["runda", "rundy", "rund", "rundy"]);
    useLang("ru");
    expect([1, 3, 5, 21].map(T.footer.rounds)).toEqual(["раунд", "раунда", "раундов", "раунд"]);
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

  it("puts every count in its own form, the rounds of Learn's finish too", () => {
    useLang("en");
    expect(T.finish.took(1, 1, 38)).toBe("1 day · 1 round · 38 wpm");
    expect(T.finish.took(null, 80, 38)).toBe("80 rounds · 38 wpm"); // the days are not known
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
