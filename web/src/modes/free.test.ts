import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FreeStats, PortionRequest, Result } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { freeLength, freeLevel, freeSource, LENGTHS, setLength, setLevel } from "./free";

/** typed is the history of rounds of free typing with these speeds, each of a level and a length. */
const typed = (...rounds: { level: number; length: string; wpm: number }[]) =>
  ({ wordLevels: [200, 500], history: { rounds, count: rounds.length }, tired: false }) as unknown as FreeStats;

describe("free typing", () => {
  const asked: PortionRequest[] = [];
  const saved: Result[] = [];
  const kept = new Map<string, string>();

  beforeEach(() => {
    asked.length = saved.length = 0;
    kept.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
    });
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url === "/api/free/portion") asked.push(JSON.parse(String(init?.body)));
      if (url === "/api/free/results") saved.push(JSON.parse(String(init?.body)));
      const answer = url.endsWith("/portion") ? { words: [["the"]], focus: "", pairs: [] } : (app.free ?? {});
      return new Response(JSON.stringify(answer));
    });
    setLevel(1);
    setLength({ kind: "words", n: 30 });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    app.learn = app.practice = app.free = null;
  });

  /** round is a finished round of this speed: ten letters, one every so many ms. */
  const round = (wpm: number) => {
    const r = new Round({ mark: () => {}, extras: () => {} });
    r.append([["abcdefghijk"]]);
    [..."abcdefghijk"].forEach((c, i) => {
      r.type(c, 1000 + (i * 12000) / wpm);
    });
    return r;
  };

  it("asks for the words of the level picked, and saves the round with it", async () => {
    setLevel(4);
    setLength({ kind: "time", n: 60 });
    const source = freeSource();
    await source.start();
    await source.finish(round(60), 60);
    expect(asked).toEqual([{ start: true, recent: [], retry: [], kind: "sprint", level: 4 }]);
    expect(saved).toMatchObject([{ kind: "sprint", level: 4, length: "time-60" }]);
  });

  it("asks for no more words once a round of words has them all; a time round goes on", async () => {
    const r = round(60);
    vi.spyOn(r, "wordsLoaded", "get").mockReturnValue(30);
    expect(await freeSource().next(0, r)).toEqual([]);
    setLength({ kind: "time", n: 15 });
    expect(await freeSource().next(0, r)).toEqual([["the"]]);
  });

  it("calls a round the best against rounds of the same words and length alone", async () => {
    const best = async (...rounds: Parameters<typeof typed>) => {
      app.free = typed(...rounds);
      return (await freeSource().finish(round(60), 10)).result?.best;
    };
    const same = { level: 1, length: "words-30" };
    expect(await best()).toBe(false); // nothing to be better than
    expect(await best({ ...same, wpm: 40 })).toBe(true);
    expect(await best({ ...same, wpm: 40 }, { ...same, wpm: 90 })).toBe(false);
    expect(await best({ ...same, wpm: 40 }, { level: 2, length: "words-30", wpm: 90 })).toBe(true);
    expect(await best({ ...same, wpm: 40 }, { level: 1, length: "time-15", wpm: 90 })).toBe(true);
  });

  it("takes the usual round where the browser keeps a length or a level there is none of", () => {
    app.length = "words-7";
    app.level = 40;
    expect([freeLength(), freeLevel()]).toEqual([{ kind: "words", n: 30 }, 1]);
    for (const length of LENGTHS) {
      setLength(length);
      expect(freeLength()).toEqual(length);
    }
  });
});
