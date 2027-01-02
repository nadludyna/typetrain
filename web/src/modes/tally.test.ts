import { describe, expect, it } from "vitest";
import { Round } from "../core/round";
import { tally } from "./tally";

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

describe("tally", () => {
  it("names the slowest and the fastest words, none twice and no short one as the fastest", () => {
    const { slowest, fastest, flaws } = tally(
      typed({ first: 100, house: 500, other: 90, water: 400, it: 10, table: 300, green: 80, world: 70 }),
    );
    expect(slowest.map((w) => w.word)).toEqual(["house", "water", "table"]);
    expect(fastest.map((w) => w.word)).toEqual(["world", "green", "other"]);
    expect(flaws).toEqual([]);
  });

  it("leaves a word with a mistake to the mistakes, also once it was right", () => {
    const { slowest, flaws } = tally(typed({ first: 100, house: 500, other: 90 }, ["house"]));
    expect(flaws.map((word) => word.map((l) => l.char).join(""))).toEqual(["house"]);
    expect(slowest.map((w) => w.word)).toEqual(["first", "other"]);
  });

  it("counts the seconds", () => {
    expect(tally(typed({ first: 200, house: 200 })).seconds).toBe(2);
  });
});
