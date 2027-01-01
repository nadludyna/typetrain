import { describe, expect, it } from "vitest";
import { Round } from "../core/round";
import { Sheet } from "./sheet.svelte";

/** typed is a whole round of these words, each with a mistake, on a sheet with lines of `cols` letters. */
function typed(words: string[], cols: number, centred = false) {
  const sheet = new Sheet(centred);
  sheet.fit(cols, 3);
  const round = new Round(sheet, words.length);
  round.append([words]);
  sheet.add(round);
  const before = sheet.starts;
  [...words.join(" ")].forEach((c, i) => {
    round.type(c === " " ? " " : "x", i * 100);
  });
  sheet.add(round);
  return { sheet, round, before };
}
const linesOf = (sheet: Sheet) =>
  sheet.starts.map((from, i) =>
    sheet.chars
      .slice(from, sheet.starts[i + 1])
      .join("")
      .trimEnd(),
  );

describe("Sheet", () => {
  it("sets the words that come back one after another, a new line only where there is no room", () => {
    const { sheet } = typed(["aaaa", "bbbb", "cccc"], 24);
    expect(linesOf(sheet)).toEqual(["aaaa bbbb cccc aaaa bbbb", "cccc"]);
  });

  it("fills each line as the words come one by one, and moves none that stands", () => {
    const words = "their house was very small but warm and around make start trouble a strength of it".split(" ");
    for (let cols = 8; cols < 60; cols++) {
      const sheet = new Sheet(false);
      sheet.fit(cols, 3);
      const round = new Round(sheet, words.length);
      for (const word of words) {
        const before = sheet.starts;
        round.append([[word]]);
        sheet.add(round);
        expect(sheet.starts.slice(0, before.length)).toEqual(before);
      }
      const lines = linesOf(sheet);
      for (const [i, line] of lines.entries()) {
        expect(line.length).toBeLessThanOrEqual(cols);
        const [next] = lines[i + 1]?.split(" ") ?? [];
        if (next) expect(`${line} ${next}`.length, `"${next}" had room after "${line}"`).toBeGreaterThan(cols);
      }
    }
  });

  it("leaves the lines on the screen as they are when words come back", () => {
    const { sheet, before } = typed(["aaaa", "bbbb", "cccc", "dddd", "eeee"], 14, true);
    expect(sheet.starts.slice(0, before.length)).toEqual(before);
  });

  it("sets them the same way in a window of another width", () => {
    const { sheet } = typed(["aaaa", "bbbb", "cccc"], 24);
    expect(sheet.fit(19, 3)).toBe(true);
    expect(linesOf(sheet)).toEqual(["aaaa bbbb cccc aaaa", "bbbb cccc"]);
    expect(sheet.fit(19, 3)).toBe(false);
  });

  it("shows a round put aside as it was", () => {
    const { sheet, round } = typed(["aaaa", "bbbb"], 9);
    const again = new Sheet(false);
    again.again(round, sheet);
    expect(linesOf(again)).toEqual(linesOf(sheet));
    expect(again.marks).toEqual(sheet.marks);
    expect(again.clean).toEqual(sheet.clean);
    expect(again.back).toBe(sheet.back);
    expect(again.held).toBe(sheet.held);
  });

  it("keeps the letters a word was chosen for, also once put aside", () => {
    const sheet = new Sheet(false);
    sheet.fit(20, 3);
    const round = new Round(sheet, 3);
    round.append([["house"]]);
    sheet.add(round);
    round.append([["about"]], "ou");
    sheet.add(round);
    expect([...sheet.chosen]).toEqual([8, 9]);
    const again = new Sheet(false);
    again.again(round, sheet);
    expect([...again.chosen]).toEqual([8, 9]);
  });

  it("never moves the text back down as its last words come", () => {
    const words = "aaaa bbbb cccc dddd eeee ffff".split(" ");
    const sheet = new Sheet(false);
    sheet.fit(14, 2); // three words in a line, two lines shown: all of the round fits
    const round = new Round(sheet, words.length);
    round.append([words.slice(0, 5)]);
    sheet.add(round);
    [..."aaaa bbbb cccc "].forEach((c, i) => {
      round.type(c, i * 100);
    });
    const before = sheet.scrollAt(sheet.rowOf(round.pos));
    round.append([words.slice(5)]);
    sheet.add(round);
    expect([before, sheet.scrollAt(sheet.rowOf(round.pos))]).toEqual([1, 1]);
  });
});
