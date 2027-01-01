import { describe, expect, it } from "vitest";
import { type Found, foundFrom, full, LINE, need, round, share } from "./drill";
import { LETTERS } from "./letters";

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}
const FULL = need(0);
const all: Found = Object.fromEntries([...LETTERS].map((ch) => [ch, FULL]));
const count = (line: string, ch: string) => line.split(ch).length - 1;

/** play types rounds until every letter is found; `hard` are missed the first `misses` times they come. */
function play(seed: number, hard: string, misses: number) {
  const rand = seeded(seed);
  const found: Record<string, number> = {};
  const missed: Record<string, number> = {};
  const lines: string[] = [];
  let again: string[] = [];
  while (share(found, FULL) < 1 && lines.length < 60) {
    const line = round(found, FULL, again, rand);
    lines.push(line);
    again = [];
    const counted = new Set<string>();
    for (const ch of line) {
      if (hard.includes(ch) && (missed[ch] ?? 0) < misses) {
        missed[ch] = (missed[ch] ?? 0) + 1;
        again.push(ch);
      } else if (!counted.has(ch) && !again.includes(ch)) found[ch] = Math.min(FULL, (found[ch] ?? 0) + 1);
      counted.add(ch);
    }
  }
  return lines;
}

describe("a round of Keys", () => {
  const seeds = Array.from({ length: 60 }, (_, i) => i + 1);

  it("has LINE keys and never one twice in a row, whatever is found or missed", () => {
    for (const seed of seeds) {
      const rand = seeded(seed);
      for (const found of [{}, all, { f: 2, j: 1, q: FULL }])
        for (const again of ["", "q", "qz", "fjdksla", LETTERS]) {
          for (const times of [FULL, need(1)]) {
            const line = round(found, times, [...again], rand);
            expect(line, `${again}/${times}/${seed}`).toHaveLength(LINE);
            expect(line, `${again}/${times}/${seed}`).not.toMatch(/(.)\1/);
          }
        }
    }
  });

  it("begins under the index fingers and goes through every letter in a few rounds", () => {
    for (const seed of seeds) {
      const lines = play(seed, "", 0);
      expect(new Set(lines[0])).toEqual(new Set("fjdksl"));
      expect(lines.length).toBeLessThanOrEqual(11);
      for (const ch of LETTERS) expect(count(lines.join(""), ch), ch).toBeGreaterThanOrEqual(FULL);
    }
  });

  it("brings a letter that took help back in the next round, and more often in all", () => {
    for (const seed of seeds) {
      expect(count(round({}, FULL, ["z"], seeded(seed)), "z")).toBe(2);
      const text = play(seed, "qz", 4).join("");
      expect(count(text, "q") + count(text, "z")).toBeGreaterThanOrEqual(2 * (FULL + 4));
    }
  });
});

describe("a later lap", () => {
  it("asks for every letter once, in three rounds", () => {
    const rand = seeded(5);
    const found: Record<string, number> = {};
    for (let n = 0; n < 3; n++) for (const ch of round(found, need(1), [], rand)) found[ch] = 1;
    expect(share(found, need(1))).toBe(1);
  });
});

describe("what is kept of Keys", () => {
  it("reads back what was kept and drops what cannot be", () => {
    expect(foundFrom(JSON.parse(JSON.stringify({ f: 2, j: 3 })))).toEqual({ f: 2, j: 3 });
    expect(foundFrom({ f: 3, j: -1, d: "2", k: 1.5, ж: 1, constructor: 2 })).toEqual({ f: 3 });
    for (const bad of [null, 3, "f", []]) expect(foundFrom(bad)).toEqual({});
  });

  it("counts from none to all", () => {
    expect(share({}, FULL)).toBe(0);
    expect(share(all, FULL)).toBe(1);
    expect(full({ ...all, q: 2 }, FULL)).toBe(25);
  });
});
