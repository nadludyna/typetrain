import { describe, expect, it } from "vitest";
import type { Letter } from "../core/api-types";
import { app } from "../core/state.svelte";
import { learnFocus, learnTarget, liveLevel } from "./learn";

const letter = (char: string, open: boolean): Letter => ({ char, count: 0, level: 0, avgMs: 0, mastered: false, open });
const learn = (unlocked: number, focus = "") => ({
  letters: ["s", "a", "l", "d", "f"].map((c, i) => letter(c, i < unlocked)),
  unlocked,
  focus,
  mastery: 90,
});

describe("learnFocus", () => {
  it("is the letter the server picked for the round when it is open", () => {
    expect(learnFocus(learn(4), "a")).toBe("a");
  });

  it("is the letter the stats name before a round has started", () => {
    expect(learnFocus(learn(4, "a"), "")).toBe("a");
    expect(learnFocus(learn(4, "a"), "l")).toBe("l");
  });

  it("is the newest open letter when neither names an open one", () => {
    expect(learnFocus(learn(4), "")).toBe("d");
    expect(learnFocus(learn(4), "f")).toBe("d");
  });

  it("is nothing without Learn's stats", () => {
    expect(learnFocus(null, "a")).toBe("");
  });
});

describe("learnTarget", () => {
  it("is the newest letter, to the mastery mark, while nothing slipped", () => {
    const t = learnTarget(learn(4), "d");
    expect([t?.letter.char, t?.line, t?.next?.char, t?.holding]).toEqual(["d", 90, "f", false]);
  });

  it("is a slipped older letter, back to the mastery mark: the server keeps it in focus until then", () => {
    // "a" slipped: the rounds lean on it, not on "d", until it is at the mark again (being over the slip line is not enough)
    const t = learnTarget(learn(4), "a");
    expect([t?.letter.char, t?.line, t?.next?.char, t?.holding]).toEqual(["a", 90, "f", true]);
  });

  it("is the slipped letter the stats name before a round has started", () => {
    const t = learnTarget(learn(4, "a"), "");
    expect([t?.letter.char, t?.holding]).toEqual(["a", true]);
  });

  it("is nothing without Learn's stats", () => {
    expect(learnTarget(null, "a")).toBeNull();
  });
});

describe("liveLevel", () => {
  const rules = { accWindow: 100, accPrior: 1 };
  const typed = (count: number, level: number): Letter => ({
    char: "s",
    count,
    level,
    avgMs: 0,
    mastered: false,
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
