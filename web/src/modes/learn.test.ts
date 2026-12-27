import { describe, expect, it } from "vitest";
import type { LearnStats, Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { learnFocus, learnNote, learnTarget, liveLevel } from "./learn";

const letter = (char: string, open: boolean): Letter => ({ char, count: 0, level: 0, avgMs: 0, open });
const learn = (unlocked: number, focus = "") => ({
  letters: ["s", "a", "l", "d", "f"].map((c, i) => ({ ...letter(c, i < unlocked), level: 95 })),
  unlocked,
  focus,
  slip: 90,
});

describe("learnFocus", () => {
  it("is the letter the server picked for the round when it is open", () => {
    expect(learnFocus(learn(4), "a")).toBe("a");
  });

  it("is the letter the stats name before a round has started", () => {
    expect(learnFocus(learn(4, "a"), "")).toBe("a");
    expect(learnFocus(learn(4, "a"), "l")).toBe("l");
  });

  it("is nothing without Learn's stats", () => {
    expect(learnFocus(null, "a")).toBe("");
  });
});

describe("learnTarget", () => {
  it("is the newest letter while nothing slipped", () => {
    const t = learnTarget(learn(4), "d");
    expect([t?.letter.char, t?.next?.char, t?.holding]).toEqual(["d", "f", false]);
  });

  it("is an older letter that slipped and holds the next one back", () => {
    const t = learnTarget(learn(4), "a");
    expect([t?.letter.char, t?.next?.char, t?.holding]).toEqual(["a", "f", true]);
  });

  it("holds the next one back in the first lesson too, while any letter is under the slip line", () => {
    const first = (others: number) => {
      const s = learn(4, "d");
      return learnTarget({ ...s, letters: s.letters.map((l) => ({ ...l, level: l.char === "d" ? 80 : others })) });
    };
    expect([first(89)?.letter.char, first(89)?.holding]).toEqual(["d", true]);
    expect([first(90)?.letter.char, first(90)?.holding]).toEqual(["d", false]);
  });

  it("is the slipped letter the stats name before a round has started", () => {
    const t = learnTarget(learn(4, "a"), "");
    expect([t?.letter.char, t?.holding]).toEqual(["a", true]);
  });

  it("is nothing without Learn's stats", () => {
    expect(learnTarget(null, "a")).toBeNull();
  });
});

describe("learnNote", () => {
  const note = (unlocked: number, count = 50, others = 50) => {
    const letters = learn(unlocked).letters.map((l) => ({ ...l, count: l.char === "a" ? count : others, level: 60 }));
    app.learn = {
      ...learn(unlocked, "a"),
      letters,
      mastery: 95,
      accWindow: unlocked < 5 ? 100 : 0,
    } as unknown as LearnStats;
    app.liveLetters = {};
    const said = learnNote(app.learn.letters[1] ?? letter("a", true), 60);
    app.learn = null;
    return said;
  };

  it("says that rounds lean on an older letter until it is back at the mark", () => {
    expect(note(4)).toBe(T.letter.noteHold("A", T.letter.accuracy(60), 95));
  });

  it("does not once every letter is open: then each round leans on the lowest one", () => {
    expect(note(5)).toBe(`A: ${T.letter.mastered(60)}.`);
  });

  it("speaks of all the first letters before the first round: none of them is newer than the others", () => {
    expect(note(4, 0, 0)).toBe("4 letters to start with. Bring each to 95% accuracy.");
  });

  it("names the accuracy as a new letter's goal only while the mark is of the accuracy alone", () => {
    expect(note(4, 0)).toContain("accuracy");
    expect(note(5, 0)).toBe("A is new. Bring it to 95%.");
  });
});

describe("liveLevel", () => {
  const rules = { accWindow: 100, accPrior: 1 };
  const typed = (count: number, level: number): Letter => ({
    char: "s",
    count,
    level,
    avgMs: 0,
    open: true,
  });

  it("is the saved level, rounded down, before the letter is pressed in the round", () => {
    app.liveLetters = {};
    expect(liveLevel(typed(40, 94.9), rules)).toBe(94);
  });

  it("starts a letter never typed from its first presses, as the server will count them, not from a 0", () => {
    app.liveLetters = { s: [15, 15] };
    expect(liveLevel(typed(0, 0), rules)).toBe(93); // 15 right of 15, one miss added: 15/16
  });

  it("counts the round's presses on after the saved ones", () => {
    app.liveLetters = { s: [10, 10] };
    expect(liveLevel(typed(50, 90), rules)).toBe(91); // 0.9 of 51, then 10 of 10: 55.9 of 61
  });

  it("lets the round's presses push the oldest saved ones out of the window", () => {
    app.liveLetters = { s: [100, 100] };
    expect(liveLevel(typed(100, 50), rules)).toBe(99); // the window is the round's alone: 100 of 101
  });
});
