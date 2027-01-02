import { describe, expect, it } from "vitest";
import { Round } from "../core/round";
import { type TypedWord, tally } from "./tally";

/** typed is a round of these words, each letter so many ms after the last; a word in `missed` begins with a wrong one. */
function typed(words: Record<string, number>, missed: string[] = []) {
  const names = Object.keys(words);
  const round = new Round({ mark() {}, extras() {} }, names.length);
  round.append([names]);
  let now = 0;
  const first = names.length;
  for (let n = 0; round.pos < round.endAt; n++) {
    const word = round.text.slice(round.pos, round.wordEnd(round.pos));
    [...word].forEach((ch, i) => {
      now += words[word] ?? 0;
      round.type(n < first && !i && missed.includes(word) ? "x" : ch, now);
    });
    now += words[word] ?? 0;
    if (round.text[round.pos] === " ") round.type(" ", now);
  }
  return round;
}

const text = (word: TypedWord) => word.letters.map(({ char }) => char).join("");

describe("tally", () => {
  it("has every word in the order of the text, each with its place between the slowest and the fastest", () => {
    const { words, missed } = tally(typed({ first: 100, house: 500, other: 90, water: 400, green: 80 }));
    expect(words.map((word) => [text(word), word.step])).toEqual([
      ["first", 2],
      ["house", 0],
      ["other", 3],
      ["water", 1],
      ["green", 4],
    ]);
    expect(missed).toBe(0);
  });

  it("gives words as fast as each other one colour, the middle one", () => {
    const { words } = tally(typed({ here: 100, were: 100, them: 100, they: 100 }));
    expect(new Set(words.slice(1).map(({ step }) => step)).size).toBe(1);
  });

  it("has a word with a mistake once, with the letter that was wrong", () => {
    const { words, missed } = tally(typed({ first: 100, house: 500, other: 90 }, ["house"]));
    expect(words.map(text)).toEqual(["first", "house", "other"]);
    expect(missed).toBe(1);
    expect(words[1]?.missed).toBe(true);
    expect(words[1]?.letters.map(({ bad }) => bad)).toEqual([true, false, false, false, false]);
  });

  it("counts the seconds", () => {
    expect(tally(typed({ first: 200, house: 200 })).seconds).toBe(2);
  });
});
