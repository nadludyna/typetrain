import { describe, expect, it } from "vitest";
import { en } from "./texts/en";
import { pl } from "./texts/pl";
import { ru } from "./texts/ru";
import { T, useLang } from "./texts.svelte";

describe("texts", () => {
  it("has every English text in Polish and Russian", () => {
    for (const table of [pl, ru]) expect(Object.keys(table).sort()).toEqual(Object.keys(en).sort());
  });

  it("gives Practice's switches, which stand in one row, names that differ in more than an ending", () => {
    // "Обычный" beside "Обычная" reads as one choice made twice
    const stem = (w = "") => w.toLowerCase().slice(0, 5);
    for (const t of [en, pl, ru]) {
      const names = [
        t["kind.usual"],
        t["kind.sprint"],
        t["difficulty.normal"],
        t["difficulty.expert"],
        t["difficulty.master"],
      ];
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
  });

  it("puts every count in its own form, the rounds of Learn's finish too", () => {
    useLang("en");
    expect(T.finish.took(1, 1, 38)).toBe("1 day · 1 round · 38 wpm");
    expect(T.stats.slips("j", 1)).toBe("miss on J");
    expect(T.stats.slips("j", 3)).toBe("misses on J");
    useLang("ru");
    expect(T.finish.took(21, 21, 38)).toBe("21 день · 21 раунд · 38 сл/мин");
    expect(T.finish.took(3, 22, 38)).toBe("3 дня · 22 раунда · 38 сл/мин");
    expect(T.stats.slips("j", 5)).toBe("промахов мимо J");
    useLang("pl");
    expect(T.finish.took(5, 22, 38)).toBe("5 dni · 22 rundy · 38 sł./min");
    useLang("en");
  });
});
