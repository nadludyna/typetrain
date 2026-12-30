import { describe, expect, it, vi } from "vitest";
import type { LearnStats, Letter } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { learnNews, learnSource, marksAfter, reached } from "./learn";
import { marks } from "./marks.svelte";

const letter = (char: string, level: number, more: Partial<Letter> = {}): Letter => ({
  char,
  count: level,
  level,
  open: true,
  done: level === 100,
  ...more,
});
const press = (char: string, errors = 0) => ({ char, errors, ms: 100 });

const tempo = (inside: number, start: number) => ({ s: { inside, start }, a: { inside, start }, l: { inside, start } });
const rules = { gain: 5, loss: 10, slowTo: 50, tempo: tempo(200, 400), slip: 80 };
const levels = (stats: Parameters<typeof marksAfter>[0], presses: ReturnType<typeof press>[]) =>
  Object.fromEntries(Object.entries(marksAfter(stats, presses).marks).map(([char, m]) => [char, m.level]));

describe("marksAfter", () => {
  const stats = { letters: [letter("s", 0), letter("a", 95), letter("l", 5)], ...rules };

  it("adds for a right press and takes for a miss, between 0 and 100, as the server does", () => {
    expect(levels(stats, [])).toEqual({ s: 0, a: 95, l: 5 });
    expect(levels(stats, [press("s"), press("s", 2), press("s"), press("a"), press("a"), press("l", 1)])).toEqual({
      s: 5,
      a: 100,
      l: 0,
    });
    expect(levels(stats, [press("a"), press("a", 1), press(" ")])).toEqual({ s: 0, a: 90, l: 5 });
  });

  it("fills a letter halfway at any speed, and on from there only in tempo", () => {
    const slow = (n: number) => Array.from({ length: n }, () => ({ char: "s", errors: 0, ms: 900 }));
    const half = { ...stats, letters: [letter("s", 40)] };
    expect(levels(half, [press(" "), ...slow(1)])).toEqual({ s: 45 });
    const { marks, presses } = marksAfter(half, [press(" "), ...slow(4)]);
    expect(marks.s).toEqual({ level: 50, done: false });
    expect(presses.map((p) => p.counts)).toEqual([false, true, true, false, false]);
    expect(levels({ ...stats, letters: [letter("s", 70)] }, [press(" "), ...slow(3)])).toEqual({ s: 70 });
  });

  it("adds in the upper half only for a press in tempo, and gives the first press of a word its own", () => {
    const at = (char: string, ms: number) => ({ char, errors: 0, ms });
    const { marks, presses } = marksAfter({ ...stats, letters: [letter("s", 60)] }, [
      at("s", 0),
      at("s", 201),
      at("s", 200),
      at("s", 0),
      at(" ", 9),
      at("s", 401),
    ]);
    expect(marks.s?.level).toBe(70);
    expect(presses.map((p) => p.counts)).toEqual([true, false, true, false, false, false]);
    // any right press counts until the typist's usual time is known
    const free = { ...stats, tempo: tempo(0, 0) };
    expect(marksAfter(free, [at("s", 1900), at("s", 0)]).marks.s?.level).toBe(10);
  });

  it("keeps a letter mastered until it falls under the slip", () => {
    const missed = (n: number) =>
      marksAfter(stats, [press("a"), ...Array.from({ length: n }, () => press("a", 1))]).marks.a;
    expect(missed(2)).toEqual({ level: 80, done: true });
    expect(missed(3)).toEqual({ level: 70, done: false });
  });
});

describe("reached", () => {
  const stats = { letters: [letter("s", 100), letter("a", 95), letter("l", 0, { open: false })], ...rules };

  it("is when the letter it is about is mastered, after five words or more", () => {
    expect(reached(stats, "a", [press("a")], 4)).toBe(false);
    expect(reached(stats, "a", [press("a")], 5)).toBe(true);
    expect(reached(stats, "a", [press("s")], 5)).toBe(false);
  });

  it("is never in a round with nothing to master, which has its own length", () => {
    expect(reached(stats, "s", [press("s")], 14)).toBe(false);
  });
});

describe("the end of a round", () => {
  const stats = (open: boolean) => ({
    letters: [letter("s", 80), letter("a", 0, { open }), letter("l", 0, { open: false })],
    history: { rounds: [], count: 1 },
    unlocked: open ? 2 : 1,
    focus: "s",
    ...rules,
    check: { ready: false, words: 15 },
  });
  const end = async (answer: { newLetter?: string; finished?: boolean; skilled?: boolean }) => {
    app.learn = stats(false) as unknown as LearnStats;
    if (!answer.skilled) app.offered = true;
    const sent: { length?: string }[] = [];
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (!url.endsWith("/results")) return new Response(JSON.stringify(stats(!!answer.newLetter)));
      sent.push(JSON.parse(String(init?.body)));
      return new Response(
        JSON.stringify({ newLetter: "", newWords: ["as"], finished: false, skilled: false, ...answer }),
      );
    });
    const r = new Round({ mark: () => {}, extras: () => {} });
    const { next, result } = await learnSource().finish(r);
    vi.unstubAllGlobals();
    app.learn = null;
    return { next, result, length: sent[0]?.length };
  };

  it("has the round's numbers and no card, and is saved with the most words it may have", async () => {
    expect(await end({})).toMatchObject({ next: null, result: { round: { accuracy: 100 } }, length: "words-30" });
  });

  it("is a card when the round opened a letter or mastered the last one", async () => {
    expect((await end({ newLetter: "a" })).next).toEqual({
      show: "opened",
      letter: "a",
      words: ["as"],
      skilled: false,
    });
    expect((await end({ finished: true })).next).toEqual({ show: "finish" });
  });

  it("advises a typist who types well once to go on to Reinforce, after the new letter if there is one", async () => {
    app.offered = false;
    expect((await end({ newLetter: "a", skilled: true })).next).toEqual({
      show: "opened",
      letter: "a",
      words: ["as"],
      skilled: true,
    });
    expect(app.offered).toBe(true);
    expect((await end({ skilled: true })).next).toBeNull();
    app.offered = false;
    expect((await end({ skilled: true })).next).toEqual({ show: "skilled" });
  });
});

describe("the letter a round is about", () => {
  /** round is a round whose words the server chose for s, which it had at one level and leaves at another. */
  const round = async (before: Letter, after: Letter) => {
    const stats = (l: Letter) => ({
      letters: [l],
      focus: "s",
      unlocked: 1,
      ...rules,
      check: { ready: false },
      history: { rounds: [], count: 1 },
    });
    app.learn = stats(before) as unknown as LearnStats;
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    vi.stubGlobal(
      "fetch",
      async (url: string) =>
        new Response(JSON.stringify(url.endsWith("/portion") ? { words: [["as"]], focus: "s" } : stats(after))),
    );
    const source = learnSource();
    await source.start();
    const aim = marks.aim;
    const { result } = await source.finish(new Round({ mark: () => {}, extras: () => {} }));
    vi.unstubAllGlobals();
    app.learn = null;
    return { aim, letter: source.aim?.()?.letter, news: learnNews(result)?.text };
  };

  it("is the one the server names, and stands out in the text", async () => {
    const { aim, letter: shown } = await round(letter("s", 40), letter("s", 40));
    expect(aim).toEqual({ letter: "s", check: false });
    expect(shown).toBe("s");
  });

  it("is named when the round has mastered it, and only then", async () => {
    const news = async (from: number, to: number) => (await round(letter("s", from), letter("s", to))).news;
    expect(await news(40, 65)).toBeUndefined();
    expect(await news(40, 100)).toBe("S mastered");
    expect(await news(100, 90)).toBeUndefined();
  });
});

describe("a check", () => {
  const run = async (keys: string, newLetter: string) => {
    app.learn = {
      letters: [letter("s", 100), letter("a", 0, { open: false })],
      ...rules,
      check: { ready: true, words: 15 },
      focus: "s",
      unlocked: 1,
      history: { rounds: [], count: 1 },
    } as unknown as LearnStats;
    const sent: { kind: string; length: string }[] = [];
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (init?.body) sent.push(JSON.parse(String(init.body)));
      return new Response(
        JSON.stringify(url.includes("/stats") ? app.learn : { words: [], newLetter, newWords: ["as"] }),
      );
    });
    const source = learnSource();
    await source.start();
    expect(marks.aim).toEqual({ letter: "a", check: true }); // the one it opens
    expect(source.aim?.()).toBeNull(); // its words are not for one letter
    const r = new Round({ mark: () => {}, extras: () => {} }, 2);
    r.append([["ss", "ss"]]);
    for (const [i, k] of [...keys].entries()) r.type(k, 1000 + i * 100);
    const over = !!source.enough?.(r);
    const { result, next } = await source.finish(r);
    vi.unstubAllGlobals();
    app.learn = null;
    return { over, next, news: learnNews(result)?.text, asked: sent[0], sent: sent.at(-1) };
  };

  it("comes once every open letter is mastered, and opens the next one", async () => {
    const { next, news, asked, sent } = await run("ss ss", "a");
    expect([next, news]).toEqual([{ show: "opened", letter: "a", words: ["as"], skilled: false }, undefined]);
    expect(asked).toMatchObject({ kind: "check" });
    expect(sent).toMatchObject({ kind: "check", length: "words-15" });
  });

  it("goes on to its last word whatever the mistakes, and says that it opened nothing", async () => {
    marks.setHints([]);
    expect(await run("xx xx", "")).toMatchObject({ over: false, next: null, news: "Once more: S" });
    expect(marks.hints).toEqual(["s"]); // the next one shows its key
    await run("ss ss", "a");
    expect(marks.hints).toEqual([]);
  });
});
