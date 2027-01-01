import { afterEach, describe, expect, it, vi } from "vitest";
import { Round } from "../core/round";
import { LetterStream } from "./letters";
import { AHEAD, FIRST, Live } from "./live";
import { stumbleOf } from "./stumble";

const WORDS = 25;
const plan = () => Array.from({ length: 30 }, (_, i) => `w${String.fromCharCode(97 + (i % 26))}t${i > 25 ? "s" : ""}`);

/** typist types a text at 100 ms a letter, but for the letters that are slow or wrong. */
function typist(r: Round) {
  let now = 0;
  return (text: string, odd: { slow?: number; wrong?: number } = {}) => {
    [...text].forEach((ch, i) => {
      now += i === odd.slow ? 400 : 100;
      r.type(i === odd.wrong ? "q" : ch, now);
    });
  };
}

const empty = (words = 0) => new Round({ mark: () => {}, extras: () => {} }, words);

describe("stumbleOf", () => {
  const finish = (word: string, odd: { slow?: number; wrong?: number }) => {
    const r = empty();
    r.append([["plain", "words", "first", word, "end"]]);
    const type = typist(r);
    type("plain words first ");
    type(`${word} `, odd);
    return stumbleOf(r);
  };

  it("is the pair typed wrong, or the slowest one", () => {
    expect(finish("house", { slow: 2 })).toEqual({ letters: "ou", at: 19 });
    expect(finish("house", { wrong: 2 })).toEqual({ letters: "ou", at: 19 });
    expect(finish("house", { wrong: 1, slow: 3 })).toEqual({ letters: "ho", at: 18 });
  });

  it("is the first letter alone when that one is wrong, and never for being slow", () => {
    expect(finish("house", { wrong: 0 })).toEqual({ letters: "h", at: 18 });
    expect(finish("house", { slow: 0 })).toBeNull();
  });

  it("is none in a word typed evenly", () => {
    expect(finish("house", {})).toBeNull();
  });
});

describe("Live", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** start is a round under way, and what the server was asked for. */
  function start(answer: () => Promise<Response>, planned = plan()) {
    const asked: { with: string; recent: string[] }[] = [];
    vi.stubGlobal("fetch", (_: string, req: { body: string }) => {
      asked.push(JSON.parse(req.body));
      return answer();
    });
    const live = new Live(new LetterStream("practice", 1), planned, WORDS);
    const r = empty(WORDS);
    r.append(live.first());
    const type = typist(r);
    /** word types the next word and takes in what comes for it */
    const word = async (odd = {}) => {
      type(r.text.slice(r.pos, r.wordEnd(r.pos) + 1), odd);
      const more = await live.next(r);
      r.append(more.words, more.stumble?.letters);
      return more;
    };
    return { r, word, asked };
  }
  const give = (word: string) => async () => new Response(JSON.stringify({ words: [[word]], focus: "", pairs: [] }));

  it("keeps as many words ahead until the round has all of them", async () => {
    const { r, word, asked } = start(give("none"));
    for (let n = 1; n < WORDS; n++) {
      await word();
      expect(r.wordsLoaded).toBe(Math.min(WORDS, Math.max(FIRST, n + AHEAD)));
    }
    expect(r.soFar()).toEqual(plan().slice(0, WORDS));
    expect(asked).toEqual([]);
  });

  it("puts a word with the letters of a stumble at the end, in place of a planned one", async () => {
    const { r, word, asked } = start(give("tweet"));
    for (let n = 0; n < 5; n++) await word();
    const more = await word({ wrong: 1 });
    expect(asked).toMatchObject([{ with: "wf", recent: expect.arrayContaining(plan()) }]);
    expect(more).toMatchObject({ words: [["tweet"]], stumble: { letters: "wf" }, served: true });
    while (r.wordsLoaded < WORDS) await word();
    expect(r.soFar()).toHaveLength(WORDS);
  });

  it("brings the word for a stumble at once, and the planned ones wait for it", async () => {
    const { r, word } = start(give("tweet"));
    await word({ wrong: 1 });
    expect(r.soFar()).toEqual([...plan().slice(0, FIRST), "tweet"]);
    while (r.wordsLoaded - r.wordsTyped > AHEAD) await word();
    expect(r.wordsLoaded).toBe(FIRST + 1);
  });

  it("marks the letters in the word, and asks for no second one while it is to come", async () => {
    const { r, word, asked } = start(give("awful"));
    for (let n = 0; n < 5; n++) await word();
    await word({ wrong: 1 });
    expect([...r.chosen].map((i) => r.text[i]).join("")).toBe("wf");
    r.text = r.text.replace(/^(.{24})w.t/, "$1wft"); // the next word has them too
    await word({ wrong: 1 });
    expect(asked).toHaveLength(1);
  });

  it("takes a planned word with the letters, sooner than planned, when the server has no other", async () => {
    const none = async () => new Response(JSON.stringify({ words: [], focus: "", pairs: [] }));
    const { r, word } = start(none, plan().with(20, "await"));
    expect(await word({ wrong: 1 })).toMatchObject({ words: [["await"]], stumble: { letters: "wa" } });
    while (r.wordsLoaded < WORDS) await word();
    expect(r.soFar().filter((w) => w === "await")).toHaveLength(1);
  });

  it("goes on with the planned words when the server does not answer", async () => {
    const { r, word } = start(() => Promise.reject(new Error("away")));
    // none of them says that the server is back
    for (let n = 1; n < WORDS; n++) expect((await word({ wrong: 1 })).served).toBeFalsy();
    expect(new Set(r.soFar()).size).toBe(WORDS);
    expect(plan()).toEqual(expect.arrayContaining(r.soFar()));
  });
});
