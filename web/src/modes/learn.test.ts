import { describe, expect, it, vi } from "vitest";
import type { LearnStats, Letter } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { learnSource, toNext, waitsFor } from "./learn";

const letter = (char: string, open: boolean): Letter => ({ char, count: 0, level: 0, avgMs: 0, open });

/** state is Learn with these letters open, at these levels, and two more closed. */
const state = (...levels: number[]) => ({
  letters: [..."saldfeti"].slice(0, levels.length + 2).map((c, i) => ({
    ...letter(c, i < levels.length),
    level: levels[i] ?? 0,
  })),
  unlocked: levels.length,
  mastery: 95,
  slip: 90,
  fillFrom: 80,
});

describe("waitsFor", () => {
  it("is the letters under their mark: 95 for the newest, 90 for the others, as the server opens the next one", () => {
    expect(waitsFor(state(90, 89.9, 95))).toEqual(["a"]);
    expect(waitsFor(state(90, 90, 94.9))).toEqual(["l"]);
    expect(waitsFor(state(90, 90, 95))).toEqual([]);
    expect(waitsFor(state(0, 0, 0))).toEqual(["s", "a", "l"]);
  });

  it("is nothing once every letter is open: no other one comes", () => {
    const s = state(50, 60, 70);
    expect(waitsFor({ ...s, letters: s.letters.slice(0, 3) })).toEqual([]);
  });
});

describe("toNext", () => {
  it("is whole exactly when no letter is waited for", () => {
    expect(toNext(state(90, 90, 95))).toBe(1);
    for (const s of [state(90, 89.9, 95), state(100, 100, 94.9), state(0, 95, 95)]) expect(toNext(s)).toBeLessThan(1);
  });

  it("begins at nothing right after a letter has opened, however good the others are", () => {
    expect(toNext(state(99, 99, 99, 0))).toBe(0);
  });

  it("grows with any letter that gets better on its way to its mark", () => {
    const ways = [state(40, 60, 60), state(70, 60, 60), state(70, 85, 60), state(70, 85, 88), state(90, 85, 95)].map(
      toNext,
    );
    expect(ways).toEqual([...ways].sort((a, b) => a - b));
    expect(new Set(ways).size).toBe(ways.length);
  });
});

describe("the end of a lesson", () => {
  const stats = (level: number, open: boolean) => ({
    letters: [{ ...letter("s", true), count: 10, level }, { ...letter("a", open) }, { ...letter("l", false) }],
    history: { rounds: [], count: 1 },
    unlocked: open ? 2 : 1,
    mastery: 95,
    slip: 90,
    fillFrom: 80,
  });
  const end = async (newLetter: string, last = false, skilled = false) => {
    app.learn = stats(80, false) as unknown as LearnStats;
    if (!skilled) app.offered = true;
    const after = stats(90, newLetter !== "");
    if (last) for (const l of after.letters) l.open = true;
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    vi.stubGlobal(
      "fetch",
      async (url: string) => new Response(JSON.stringify(url.endsWith("/results") ? { newLetter, skilled } : after)),
    );
    const r = new Round({ mark: () => {}, extras: () => {} });
    const { next } = await learnSource().finish(r, () => true);
    vi.unstubAllGlobals();
    app.learn = null;
    return next;
  };

  it("is always a card: what the lesson gave, with the letters missing before it, or the letter it opened", async () => {
    expect(await end("")).toMatchObject({ show: "lesson", before: ["s"] });
    expect(await end("a")).toEqual({ show: "opened", letter: "a", skilled: false });
  });

  it("advises a typist who types well once to go on to Reinforce, after the new letter if there is one", async () => {
    app.offered = false;
    expect(await end("a", false, true)).toEqual({ show: "opened", letter: "a", skilled: true });
    expect(app.offered).toBe(true);
    expect(await end("", false, true)).toMatchObject({ show: "lesson" });
    app.offered = false;
    expect(await end("", false, true)).toEqual({ show: "skilled" });
  });

  it("gives the choice back to Learn when a letter opens: the next lesson is about the new one", async () => {
    app.learnPick = "s";
    await end("");
    expect(app.learnPick).toBe("s");
    await end("a");
    expect(app.learnPick).toBe("");
  });

  it("is the end of Learn when the last letter has opened", async () => {
    expect(await end("l", true)).toEqual({ show: "finish" });
  });
});
