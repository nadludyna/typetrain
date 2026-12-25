import { describe, expect, it } from "vitest";
import { Mark, Round } from "./round";

function newRound(words = 0) {
  const marks: Record<number, Mark> = {};
  const extras: Record<number, string[]> = {};
  const flaws: string[] = []; // what is underlined, in the order it was drawn
  const flaw = (start: number, end: number, on: boolean) =>
    flaws.push(`${on ? "" : "not "}${r.text.slice(start, end)}`);
  const r = new Round({ mark: (i, m) => (marks[i] = m), extras: (at, l) => (extras[at] = l), flaw }, words);
  return { r, marks, extras, flaws };
}

/** typeAll types s, one press every step ms from start. */
function typeAll(r: Round, s: string, start = 1000, step = 200) {
  let last = r.type(s[0] ?? "", start);
  [...s.slice(1)].forEach((ch, i) => {
    last = r.type(ch, start + (i + 1) * step);
  });
  return last;
}

describe("Round", () => {
  it("times every press but the first, and counts right characters", () => {
    const { r } = newRound();
    r.append([["ab", "cd"]]);
    typeAll(r, "ab c");
    expect(r.typedSamples().map((s) => s.ms)).toEqual([0, 200, 200, 200]);
    expect(r.rightChars).toBe(4);
    expect(r.accuracy()).toBe(100);
  });

  it("moves on after a wrong letter and keeps the wrong key", () => {
    const { r, marks } = newRound();
    r.append([["ab"]]);
    typeAll(r, "xb");
    expect(marks[0]).toBe(Mark.Wrong);
    expect(r.samples[0]).toEqual({ char: "a", errors: 1, ms: 0, typed: "x" });
    expect(r.accuracy()).toBe(50);
    expect(r.mistyped(0)).toEqual(["ab"]);
  });

  it("skips the rest of a word on a space, and counts each skipped letter as a miss", () => {
    const { r, marks } = newRound();
    r.append([["abc", "de"]]);
    typeAll(r, "a d");
    expect([marks[1], marks[2]]).toEqual([Mark.Skipped, Mark.Skipped]);
    expect(r.pos).toBe(5);
    expect(r.presses).toBe(5);
    expect(r.typedSamples()).toEqual([
      { char: "a", errors: 0, ms: 0 },
      { char: " ", errors: 0, ms: 200, skipped: "bc" },
      { char: "d", errors: 0, ms: 200, skipped: "e" },
    ]);
  });

  it("marks a whole word when it is left with a mistake, until the typist goes back into it", () => {
    const { r, flaws } = newRound();
    r.append([["abc", "de", "fg", "hi"]]);
    typeAll(r, "xbc"); // the wrong letter alone, while the word is typed
    expect(flaws).toEqual([]);
    r.type(" ", 2000);
    expect(flaws).toEqual(["abc"]);
    typeAll(r, "de fgx d ", 2200); // a right word, one with a letter too many, one with its end left out
    expect(flaws).toEqual(["abc", "fg", "hi"]);
    expect(r.flaws.map((on, i) => (on ? r.text[i] : ".")).join("")).toBe("abc....fg.hi.");
    r.backspace(false, 5000);
    expect(flaws.at(-1)).toBe("not hi");
  });

  it("names only the letters still left out once the word is typed again", () => {
    const { r } = newRound();
    r.append([["abc", "de"]]);
    typeAll(r, "a ");
    r.backspace(false, 1400);
    typeAll(r, "b ", 1600);
    expect(r.typedSamples().map((s) => s.skipped)).toEqual([undefined, undefined, "c"]);
    r.backspace(false, 2000);
    typeAll(r, "c d", 2200);
    expect(r.typedSamples().map((s) => s.skipped)).toEqual([undefined, undefined, undefined, undefined, "e"]);
  });

  it("names the letters of the word the round's end cut off", () => {
    const { r } = newRound();
    r.append([["abc", "de"]]);
    typeAll(r, "a");
    expect(r.typedSamples().map((s) => s.skipped)).toEqual(["bc"]);
    typeAll(r, "bc", 1200);
    expect(r.typedSamples().map((s) => s.skipped)).toEqual([undefined, undefined, undefined]);
    r.type(" ", 1600);
    expect(r.typedSamples().at(-1)?.skipped).toBeUndefined();
  });

  it("keeps the last letter typed past a word, however many there are, and no more than ten to take back", () => {
    const { r, extras } = newRound();
    r.append([["ab", "cd"]]);
    typeAll(r, "abqwertyuiopz");
    expect(extras[2]).toHaveLength(10);
    expect(extras[2]?.at(-1)).toBe("z");
  });

  it("keeps letters typed where a space belongs as extras, errors of that space", () => {
    const { r, extras } = newRound();
    r.append([["ab", "c"]]);
    typeAll(r, "abxy ");
    expect(extras[2]).toEqual(["x", "y"]);
    expect(r.samples[2]?.errors).toBe(2);
    r.backspace(false, 3000);
    r.backspace(false, 3000);
    expect(extras[2]).toEqual(["x"]);
  });

  it("ignores a space at the start of a word", () => {
    const { r } = newRound();
    r.append([["ab"]]);
    expect(r.type(" ", 0)).toEqual({ portionDone: -1, roundDone: false, taken: false });
    expect(r.pos).toBe(0);
  });

  it("goes back one word at most, and a fixed mistake still counts", () => {
    const { r, marks } = newRound();
    r.append([["ab", "cd", "ef"]]);
    typeAll(r, "xb cd ");
    r.backspace(false, 3000); // into "cd"
    r.backspace(true, 3100); // the whole of "cd"
    r.backspace(false, 3200); // not further back
    expect(r.pos).toBe(3);
    expect(marks[3]).toBe(Mark.Untyped);
    expect(r.samples[0]?.errors).toBe(1);
    expect(r.wordsTyped).toBe(1);
  });

  it("does not time the press after a Backspace", () => {
    const { r } = newRound();
    r.append([["abc"]]);
    r.type("a", 0);
    r.type("x", 100);
    r.backspace(false, 500);
    r.type("b", 900);
    expect(r.samples[1]).toEqual({ char: "b", errors: 1, ms: 100, typed: "x" });
    r.type("c", 1000);
    expect(r.samples[2]?.ms).toBe(100);
  });

  it("a word typed again clean after going back does not come back", () => {
    const { r } = newRound();
    r.append([["ab", "cd"]]);
    typeAll(r, "ab c");
    r.backspace(false, 4000);
    r.backspace(false, 4000);
    typeAll(r, " cd ", 5000);
    expect(r.mistyped(0)).toEqual([]);
  });

  it("tells when a portion and a words round are done", () => {
    const { r } = newRound(3);
    r.append([
      ["ab", "cd"],
      ["ef", "gh"],
    ]);
    expect(r.endAt).toBe(8);
    expect(typeAll(r, "ab cd ").portionDone).toBe(0);
    const last = typeAll(r, "ef", 9000);
    expect(last.roundDone).toBe(true);
    expect(r.wordsTyped).toBe(3);
  });

  it("takes the time of a pause out of the round", () => {
    const { r } = newRound();
    r.append([["abcd"]]);
    r.type("a", 0);
    r.type("b", 1000);
    r.pause(1000);
    r.type("c", 61_000);
    expect(r.samples[2]?.ms).toBe(0);
    expect(r.lastTime).toBe(61_000);
    expect(r.startTime).toBe(60_000);
    expect(r.wpm()).toBeCloseTo(3 / 5 / (1 / 60));
  });

  it("stands its clock still through a pause: a sprint's time up is asked before the next key resumes it", () => {
    const { r } = newRound();
    r.append([["abcd"]]);
    expect(r.elapsed(5000)).toBe(0);
    r.type("a", 0);
    r.type("b", 3000);
    r.pause(3000);
    expect(r.elapsed(20_000)).toBe(3000);
    r.type("c", 20_000);
    expect(r.elapsed(21_000)).toBe(4000);
  });

  it("takes a pause out when a Backspace ends it, and counts the Backspace as a key", () => {
    const { r } = newRound();
    r.append([["abcd"]]);
    r.type("a", 0);
    r.type("x", 1000);
    r.pause(1000);
    r.backspace(false, 61_000);
    expect(r.paused).toBe(false);
    expect(r.startTime).toBe(60_000);
    expect(r.lastKey).toBe(61_000);
    r.type("b", 61_500);
    expect(r.wpm()).toBeCloseTo(2 / 5 / (1.5 / 60));
  });

  it("counts a time round over its whole length, a still end too", () => {
    const { r } = newRound();
    r.append([["abcdef"]]);
    typeAll(r, "abcde", 0, 250); // a second of typing, then nothing until the time is up
    expect(r.wpm()).toBeCloseTo(60);
    r.timeUp(15);
    expect(r.wpm()).toBeCloseTo(4);
    expect(r.seconds()).toEqual([4, 1, ...Array(13).fill(0)]);
  });

  it("has no speed before it has lasted a second: a few letters at once would be hundreds of words a minute", () => {
    const { r } = newRound();
    r.append([["abcdef"]]);
    expect(r.wpm()).toBeNull();
    typeAll(r, "ab", 0, 8);
    expect(r.wpm()).toBeNull();
    r.type("c", 999);
    expect(r.wpm()).toBeNull();
    r.type("d", 1000);
    expect(r.wpm()).toBeCloseTo(48);
  });

  it("counts the keypresses of every full second", () => {
    const { r } = newRound();
    r.append([["abcdef"]]);
    typeAll(r, "abcdef", 0, 400);
    expect(r.seconds()).toEqual([3, 2]);
  });
});
