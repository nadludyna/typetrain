import { describe, expect, it, vi } from "vitest";
import type { LearnStats, Letter } from "../core/api-types";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { accuracyAfter, inWork, learnSource } from "./learn";

const letter = (char: string, level: number, more: Partial<Letter> = {}): Letter => ({
  char,
  count: level,
  level,
  avgMs: 0,
  open: true,
  done: level === 100,
  ...more,
});
const press = (char: string, errors = 0) => ({ char, errors, ms: 100 });

describe("accuracyAfter", () => {
  const stats = { letters: [letter("s", 0), letter("a", 95), letter("l", 5)], gain: 5, loss: 10 };

  it("adds for a right press and takes for a miss, between 0 and 100, as the server does", () => {
    expect(accuracyAfter(stats, [])).toEqual({ s: 0, a: 95, l: 5 });
    expect(
      accuracyAfter(stats, [press("s"), press("s", 2), press("s"), press("a"), press("a"), press("l", 1)]),
    ).toEqual({ s: 5, a: 100, l: 0 });
    expect(accuracyAfter(stats, [press("a"), press("a", 1), press(" ")])).toEqual({ s: 0, a: 90, l: 5 });
  });
});

describe("inWork", () => {
  const names = (letters: Letter[], focus: string, pick = "", most = 6) =>
    inWork({ letters, focus }, pick, most)
      .map((l) => l.char)
      .join("");

  it("is the open letters not mastered, in the order they opened", () => {
    expect(names([letter("s", 90), letter("a", 100), letter("l", 0), letter("d", 0, { open: false })], "l")).toBe("sl");
  });

  it("has the letter the rounds lean on, picked by hand or by Learn, also a mastered one", () => {
    const letters = [letter("s", 100), letter("a", 100), letter("l", 40)];
    expect(names(letters, "l", "a")).toBe("al");
    expect(names(letters, "s")).toBe("sl");
    expect(names(letters, "l", "z")).toBe("l");
  });

  it("is so many at the most, that letter among them", () => {
    expect(
      names(
        [..."saldfeti"].map((c) => letter(c, 0)),
        "i",
        "",
        6,
      ),
    ).toBe("saldfi");
  });
});

describe("the end of a round", () => {
  const stats = (open: boolean) => ({
    letters: [letter("s", 80), letter("a", 0, { open }), letter("l", 0, { open: false })],
    history: { rounds: [], count: 1 },
    unlocked: open ? 2 : 1,
    focus: "s",
    gain: 5,
    loss: 10,
  });
  const end = async (answer: { newLetter?: string; finished?: boolean; skilled?: boolean }) => {
    app.learn = stats(false) as unknown as LearnStats;
    if (!answer.skilled) app.offered = true;
    const sent: { length?: string }[] = [];
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (!url.endsWith("/results")) return new Response(JSON.stringify(stats(!!answer.newLetter)));
      sent.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify({ newLetter: "", finished: false, skilled: false, ...answer }));
    });
    const r = new Round({ mark: () => {}, extras: () => {} });
    const { next, result } = await learnSource().finish(r, () => true);
    vi.unstubAllGlobals();
    app.learn = null;
    return { next, result, length: sent[0]?.length };
  };

  it("has the round's numbers and no card, and is saved with the length picked", async () => {
    expect(await end({})).toMatchObject({ next: null, result: { round: { accuracy: 100 } }, length: "words-15" });
    app.run = 30;
    expect(await end({})).toMatchObject({ length: "words-30" });
    app.run = 15;
  });

  it("is a card when the round opened a letter or mastered the last one", async () => {
    expect((await end({ newLetter: "a" })).next).toEqual({ show: "opened", letter: "a", skilled: false });
    expect((await end({ finished: true })).next).toEqual({ show: "finish" });
  });

  it("advises a typist who types well once to go on to Reinforce, after the new letter if there is one", async () => {
    app.offered = false;
    expect((await end({ newLetter: "a", skilled: true })).next).toEqual({ show: "opened", letter: "a", skilled: true });
    expect(app.offered).toBe(true);
    expect((await end({ skilled: true })).next).toBeNull();
    app.offered = false;
    expect((await end({ skilled: true })).next).toEqual({ show: "skilled" });
  });

  it("gives the choice back to Learn when a letter opens: the next round is about the new one", async () => {
    app.learnPick = "s";
    await end({});
    expect(app.learnPick).toBe("s");
    await end({ newLetter: "a" });
    expect(app.learnPick).toBe("");
  });
});
