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
  });
});
