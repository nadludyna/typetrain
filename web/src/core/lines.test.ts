import { describe, expect, it } from "vitest";
import { breakLines, columns } from "./lines";

const lines = (text: string, starts: number[]) => starts.map((s, i) => text.slice(s, starts[i + 1]).trimEnd());

describe("breakLines", () => {
  it("never cuts a word, and keeps every line within the columns", () => {
    const text = "jail joke joined join jerk jet jokes joint jar joker jeans ninja jade janitor jerks ";
    const set = lines(text, breakLines(text, 20));
    expect(set.join(" ")).toBe(text.trim());
    for (const line of set) expect(line.length).toBeLessThanOrEqual(20);
  });

  it("evens the lines out where filling each to the brim would leave one short", () => {
    // filled to the brim: "aaaa bbbb cc", then "dd", then the long word
    const text = "aaaa bbbb cc dd eeeeeeeeee ffff ";
    expect(lines(text, breakLines(text, 12))).toEqual(["aaaa bbbb", "cc dd", "eeeeeeeeee", "ffff"]);
  });

  it("adds words after the last line without moving a word already on it", () => {
    const before = "aaaa bbbb cccc dd ";
    const starts = breakLines(before, 14);
    const from = starts.at(-1) ?? 0;
    for (const more of ["ee ", "eeeeeeeeee ff ", "e f g h i j k l m n "]) {
      const text = before + more;
      const all = [...starts.slice(0, -1), ...breakLines(text, 14, { from, kept: before.length })];
      expect(all.slice(0, starts.length)).toEqual(starts);
      expect(all[starts.length] ?? text.length).toBeGreaterThanOrEqual(before.length);
    }
  });

  it("gives the text's last line two words at least", () => {
    const text = "aaaa bbbb cccc dddd";
    expect(lines(text, breakLines(text, 14))).toEqual(["aaaa bbbb cccc", "dddd"]);
    expect(lines(text, breakLines(text, 14, { end: true }))).toEqual(["aaaa bbbb", "cccc dddd"]);
  });

  it("gives a word wider than the line a line of its own", () => {
    const text = "aa responsibility bb ";
    expect(lines(text, breakLines(text, 10))).toEqual(["aa", "responsibility", "bb"]);
  });

  it("balances the whole short exercise without leaving a single word on the last row", () => {
    const text = "one two six ten red cat sky dog";
    expect(lines(text, breakLines(text, 24, { end: true, balance: true }))).toEqual([
      "one two six ten",
      "red cat sky dog",
    ]);
  });

  it("counts the columns a width has", () => {
    expect(columns(894, 24)).toBe(37);
    expect(columns(894, 24.5)).toBe(36);
    expect(columns(24 * 13, 24)).toBe(13);
  });
});
