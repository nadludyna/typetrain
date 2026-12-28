import { describe, expect, it } from "vitest";
import { Mark, Round } from "./round";

function newRound(words = 0) {
  const marks: Record<number, Mark> = {};
  const extras: Record<number, string[]> = {};
  const slips: Record<number, string> = {};
  const mark = (i: number, m: Mark, slip: string) => {
    marks[i] = m;
    slips[i] = slip;
  };
  const r = new Round({ mark, extras: (at, l) => (extras[at] = l) }, words);
  return { r, marks, extras, slips };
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

  it("draws the letter typed instead of the right one, until it is taken back", () => {
    const { r, slips } = newRound();
    r.append([["abc", "de"]]);
    typeAll(r, "xb d"); // a wrong letter, and one left out: nothing was typed there
    expect(slips).toEqual({ 0: "x", 1: "", 2: "", 3: "", 4: "" });
    expect(r.slips.slice(0, 5)).toEqual(["x", "", "", "", ""]);
    r.backspace(false, 3000);
    r.backspace(false, 3100);
    r.backspace(true, 3200);
    expect(slips[0]).toBe("");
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

describe("an endless text", () => {
  it("goes on in the next round with the words not typed yet", () => {
    const { r } = newRound();
    r.append([["ab", "cd"], ["ef", "gh"], []]);
    typeAll(r, "ab ");
    expect(r.rest()).toEqual([["cd"], ["ef", "gh"]]);
    typeAll(r, "cd ", 5000);
    expect(r.rest()).toEqual([["ef", "gh"]]);
  });

  it("loses the words from a place on, and goes on with others", () => {
    const { r } = newRound();
    r.append([
      ["ab", "cd"],
      ["ef", "gh"],
    ]);
    typeAll(r, "ab ");
    r.cut(r.wordEnd(6) + 1);
    expect(r.text).toBe("ab cd ef ");
    expect(r.soFar()).toEqual(["ab", "cd", "ef"]);
    expect([r.marks.length, r.samples.length, r.wordsLoaded]).toEqual([9, 9, 3]);
    r.append([["ij"]]);
    expect(r.rest()).toEqual([["cd"], ["ef"], ["ij"]]);
    // each portion is still over with its last word: more words are asked for then
    expect([typeAll(r, "cd ", 5000), typeAll(r, "ef ", 6000)].map((t) => t.portionDone)).toEqual([0, 1]);
  });
});

describe("the pace of a round", () => {
  it("is the speed of each word typed so far, and whether it was clean", () => {
    const { r } = newRound();
    r.append([["ab", "cd", "ef"]]);
    typeAll(r, "ab ", 0, 200); // the first press is not timed: two keys in 400 ms
    typeAll(r, "xd ", 600, 100); // three in 400 ms: 200, 100, 100
    r.type("e", 1000);
    const [first, second, ...rest] = r.paces();
    expect(first).toMatchObject({ word: "ab", clean: true });
    expect(first?.wpm).toBeCloseTo(60);
    expect(second).toMatchObject({ word: "cd", clean: false });
    expect(second?.wpm).toBeCloseTo(90);
    expect(rest).toEqual([]);
  });

  it("counts a word left in the middle as one with a mistake", () => {
    const { r } = newRound();
    r.append([["abc", "de"]]);
    typeAll(r, "a ");
    expect(r.paces()).toMatchObject([{ word: "abc", clean: false }]);
  });

  it("has the last word of a words round too, which no space follows", () => {
    const { r } = newRound(2);
    r.append([["ab", "cd"]]);
    typeAll(r, "ab cd");
    expect(r.paces()).toMatchObject([
      { word: "ab", clean: true },
      { word: "cd", clean: true },
    ]);
  });

  it("is taken over stretches of time in a time round, a still one too", () => {
    const { r } = newRound();
    r.append([["abcdefghij", "abcdefghij"]]);
    typeAll(r, "abcdefghij", 0, 200); // five a second for two seconds: 60 wpm
    expect(r.pacesOver(1, 1).map((p) => p.wpm)).toEqual([60]);
    expect(r.pacesOver(2, 8).map((p) => Math.round(p.wpm))).toEqual([60, 20, 0, 0]);
  });
});
