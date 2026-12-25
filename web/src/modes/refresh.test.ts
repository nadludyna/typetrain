import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Round } from "../core/round";
import { app } from "../core/state.svelte";
import { practiceLetter } from "./about";
import { learnSource } from "./learn";
import { practiceSource } from "./practice";
import { refreshAll, refreshStats } from "./refresh";

// A round of either mode trains the same letters, so it changes what both modes' stats say of them.
describe("the numbers of a letter after a round", () => {
  let saved = 0;
  /** What the server says to anything: the letter "a", one step further with every round saved in either mode. */
  const answer = () => ({
    letters: [{ char: "a", count: 10 + saved, level: 80 + saved, avgMs: 300 - saved, open: true }],
    confusions: [],
    pairs: [],
    difficulties: [],
    wordLevels: [],
    goals: [],
    owned: [],
    sprints: [15],
    history: { rounds: [], count: saved, best: 0, today: 0, since: 0 },
    standing: { level: 1, passes: 0, fails: 0, moved: 0, passesUp: 2 },
  });
  const round = () => new Round({ mark: () => {}, extras: () => {}, flaw: () => {} });
  const practise = () => practiceSource().finish(round(), () => true);

  beforeEach(async () => {
    saved = 0;
    vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {} });
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("/results")) saved++;
      return new Response(JSON.stringify(answer()));
    });
    await refreshStats();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    app.learn = app.practice = null;
  });

  it("are new after a round of Practice", async () => {
    await practise();
    expect(practiceLetter("a")).toMatchObject({ level: 81, presses: 11, ms: 299 });
  });

  it("are new after a round of Learn", async () => {
    await learnSource().finish(round(), () => true);
    expect(practiceLetter("a")).toMatchObject({ level: 81, presses: 11, ms: 299 });
  });

  it("change in Learn's result by what that round did, not by Practice's before it", async () => {
    for (let i = 0; i < 10; i++) await practise();
    const end = await learnSource().finish(round(), () => true);
    expect(end.result.letters).toEqual([{ char: "a", d: 1 }]);
  });

  it("leave no slow pair or letter of a round whose data is gone", async () => {
    const lean = () => ({ focus: "a", pairs: [{ pair: "th", cost: 420 }] });
    app.leans = { learn: lean(), practice: lean() };
    await refreshAll("learn");
    expect(app.leans).toEqual({ learn: { focus: "", pairs: [] }, practice: lean() });
    app.leans.learn = lean();
    await refreshAll("all");
    expect(app.leans).toEqual({ learn: { focus: "", pairs: [] }, practice: { focus: "", pairs: [] } });
  });

  it("name the letter of the next round as soon as a round is saved", async () => {
    app.leans.learn = { focus: "a", pairs: [] };
    await learnSource().finish(round(), () => true);
    expect(app.leans.learn.focus).toBe("");
  });
});
