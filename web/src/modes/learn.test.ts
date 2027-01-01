import { afterEach, describe, expect, it, vi } from "vitest";
import type { LearnStats, Letter } from "../core/api-types";
import { type Pace, Round } from "../core/round";
import { app } from "../core/state.svelte";
import { aimOf, fillAfter, learnSource } from "./learn";
import { marks } from "./marks.svelte";

const rules = { gain: 5, check: 75, required: 9, half: 50, words: 10 };
const letter = (char: string, level: number): Letter => ({
  char,
  count: level,
  level,
  open: true,
  done: level === 100,
});
const stats = (focus: string, ...letters: Letter[]) =>
  ({
    letters,
    focus,
    unlocked: letters.length,
    history: { rounds: [], count: 1 },
    ...rules,
  }) as unknown as LearnStats;

describe("what a round is about", () => {
  it("is a new letter, then the same one from memory, and a letter to repeat once all are full", () => {
    expect(aimOf(stats("a", letter("s", 100), letter("a", 0)))).toEqual({ letter: "a", step: "new" });
    expect(aimOf(stats("a", letter("s", 100), letter("a", 45)))).toEqual({ letter: "a", step: "new" });
    expect(aimOf(stats("a", letter("s", 100), letter("a", 50)))).toEqual({ letter: "a", step: "memory" });
    expect(aimOf(stats("s", letter("s", 100), letter("a", 100)))).toEqual({ letter: "s", step: "again" });
  });
});

describe("how a letter fills", () => {
  const words = (n: number, clean = true): Pace[] => Array.from({ length: n }, () => ({ word: "as", wpm: 9, clean }));

  it("goes up with every right word, no further than the half the round began in", () => {
    expect(fillAfter(rules, 0, [...words(3), ...words(2, false)])).toBe(15);
    expect(fillAfter(rules, 0, words(10))).toBe(50);
    expect(fillAfter(rules, 45, words(10))).toBe(50);
    expect(fillAfter(rules, 50, words(10))).toBe(75);
    expect(fillAfter(rules, 75, words(10))).toBe(75);
    expect(fillAfter(rules, 100, words(10))).toBe(100);
  });
});

describe("a round of Learn", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    app.learn = null;
    marks.aim = null;
  });

  /** play is a round of "as sa" typed with these keys, between two answers of the server. */
  async function play(before: LearnStats, after: LearnStats, keys = "as sa", finished = false) {
    app.learn = before;
    const sent: { length?: string }[] = [];
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url.endsWith("/portion")) return new Response(JSON.stringify({ words: [["as", "sa"]], focus: before.focus }));
      if (!url.endsWith("/results")) return new Response(JSON.stringify(after));
      sent.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ newLetter: "", finished }));
    });
    const source = learnSource();
    const { words } = await source.start();
    const during = { aim: marks.aim, letter: source.aim?.()?.letter };
    const r = new Round({ mark: () => {}, extras: () => {} }, 2);
    r.append(words);
    for (const [i, k] of [...keys].entries()) r.type(k, 1000 + i * 100);
    return { ...during, ...(await source.finish(r)), sent: sent[0], now: marks.aim };
  }

  it("says that the letter is half way, and that the next round is the same one from memory", async () => {
    const got = await play(stats("s", letter("s", 0)), stats("s", letter("s", 50)));
    expect(got).toMatchObject({ aim: { letter: "s", step: "new" }, letter: "s", flaws: [], card: null });
    expect(got.title).toBe("Round done");
    expect(got.next).toBe("Next: S without the label");
    expect(got.sent).toMatchObject({ length: "words-10" });
    expect(got.now).toEqual({ letter: "s", step: "new" }); // the row over the text stays with the round until the next
  });

  it("names the letter learnt, and the next one with its finger", async () => {
    const got = await play(stats("s", letter("s", 75)), stats("a", letter("s", 100), letter("a", 0)));
    expect(got).toMatchObject({ title: "Letter S learnt", card: null });
    expect(got.next).toMatch(/^Next: A, .*(finger|pinky)/);
  });

  it("keeps the words that had a mistake, each once", async () => {
    const { flaws } = await play(stats("s", letter("s", 0)), stats("s", letter("s", 50)), "xs sa as");
    expect(flaws).toEqual([
      [
        { char: "a", bad: true },
        { char: "s", bad: false },
      ],
    ]);
  });

  it("is a card once the last letter is full", async () => {
    expect((await play(stats("s", letter("s", 75)), stats("s", letter("s", 100)), "as sa", true)).card).toBe("finish");
  });
});
