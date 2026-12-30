import { describe, expect, it } from "vitest";
import {
  type Blind,
  echoStage,
  fall,
  falling,
  fallMs,
  find,
  gapMs,
  LIVES,
  longer,
  newBlind,
  newRain,
  press,
  RAIN_HEAL,
  type Rain,
  rainStage,
  recordsOf,
  show,
  showMs,
} from "./games";

/** seeded is a small repeatable random, so a failing game can be seen again. */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) % 2 ** 31;
    return s / 2 ** 31;
  };
}
const FRAME = 16;

describe("recordsOf", () => {
  it("reads back what was kept, and takes nothing that cannot be a score", () => {
    expect(recordsOf({ echo: 7, rain: 40, blind: 12 })).toEqual({ echo: 7, rain: 40, blind: 12 });
    expect(recordsOf({ echo: -1, rain: "40", blind: 1.5, other: 3 })).toEqual({ echo: 0, rain: 0, blind: 0 });
    for (const bad of [null, 3, "x", []]) expect(recordsOf(bad)).toEqual({ echo: 0, rain: 0, blind: 0 });
  });
});

describe("Memory", () => {
  it("starts with three keys and grows by one, never with the same finger twice in a row", () => {
    const FINGERS = ["qaz", "wsx", "edc", "rfvtgb", "yhnujm", "ik", "ol", "p"];
    for (let seed = 1; seed <= 100; seed++) {
      const rand = seeded(seed);
      let chain = longer("", rand);
      expect(chain).toHaveLength(3);
      for (let n = 4; n <= 30; n++) {
        const next = longer(chain, rand);
        expect(next.slice(0, -1)).toBe(chain);
        chain = next;
      }
      const fingers = [...chain].map((ch) => FINGERS.findIndex((keys) => keys.includes(ch)));
      for (const [i, f] of fingers.entries()) if (i) expect(f, chain).not.toBe(fingers[i - 1]);
    }
  });

  it("takes its keys from the home row first, then from the row above too, then from every letter", () => {
    const letters = { short: new Set<string>(), middle: new Set<string>(), long: new Set<string>() };
    for (let seed = 1; seed <= 60; seed++) {
      const rand = seeded(seed);
      let chain = longer("", rand);
      while (chain.length < 15) chain = longer(chain, rand);
      for (const ch of chain.slice(0, 5)) letters.short.add(ch);
      for (const ch of chain.slice(5, 8)) letters.middle.add(ch);
      for (const ch of chain.slice(8)) letters.long.add(ch);
    }
    const sorted = (set: Set<string>) => [...set].sort().join("");
    expect(sorted(letters.short)).toBe([...echoStage(0).letters].sort().join(""));
    expect(sorted(letters.middle)).toBe([...echoStage(6).letters].sort().join(""));
    expect(sorted(letters.long)).toBe("abcdefghijklmnopqrstuvwxyz");
  });

  it("lights two keys a second at most, however long the chain is", () => {
    for (let n = 3; n < 100; n++) expect(showMs(n)).toBeGreaterThanOrEqual(500);
  });
});

const READ_MS = 350; // from a letter's first moment on the screen until a quick typist can press it

/** play runs a game of Rain with a player who presses the lowest letter every `every` ms, until it ends or caught `most`. */
function play(every: number, most: number, seed = 1) {
  const rand = seeded(seed);
  let rain: Rain = newRain();
  let ms = 0;
  let since = 0;
  while (rain.lives && rain.caught < most && ms < 600_000) {
    rain = fall(rain, FRAME, rand);
    ms += FRAME;
    since += FRAME;
    const drops = falling(rain);
    const letters = drops.map((d) => d.ch);
    expect(new Set(letters).size, letters.join("")).toBe(letters.length);
    const read = drops.find((d) => d.y * d.ms >= READ_MS);
    if (since < every || !read) continue;
    rain = press(rain, read.ch).rain;
    since = 0;
  }
  return { rain, ms };
}

describe("Rain", () => {
  it("ends after three letters that nobody caught", () => {
    const { rain, ms } = play(Number.POSITIVE_INFINITY, 1);
    expect(rain).toMatchObject({ caught: 0, lives: 0 });
    expect(rain.missed.length).toBeGreaterThan(0);
    expect(new Set(rain.missed).size).toBe(rain.missed.length); // each letter once
    expect(ms / 1000).toBeGreaterThan(10); // time to look for a key first
  });

  it("gets harder: whoever is faster catches more", () => {
    const [slow, middle, fast] = [2000, 1000, 500].map((every) => play(every, 1000).rain.caught);
    expect(slow).toBeGreaterThan(5);
    expect(middle).toBeGreaterThan(slow ?? 0);
    expect(fast).toBeGreaterThan(middle ?? 0);
    for (let n = 0; n < 300; n++) {
      expect(fallMs(n + 1)).toBeLessThanOrEqual(fallMs(n));
      expect(gapMs(n + 1)).toBeLessThanOrEqual(gapMs(n));
    }
  });

  it("ends for a fast typist too, in a few minutes", () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { rain, ms } = play(120, Number.POSITIVE_INFINITY, seed);
      expect(rain.lives).toBe(0);
      expect(rain.caught).toBeGreaterThan(150);
      expect(ms / 60_000).toBeLessThan(5);
    }
  });

  it("begins with the home row", () => {
    const rand = seeded(3);
    let rain = newRain();
    for (let n = 0; n < 6; n++) {
      while (!falling(rain).length) rain = fall(rain, FRAME, rand);
      const ch = falling(rain)[0]?.ch ?? "";
      expect("asdfjkl").toContain(ch);
      rain = press(rain, ch).rain;
    }
    expect(rain.caught).toBe(6);
  });

  it("has three stages, and its letters come from the one it is in", () => {
    expect([0, 5, 6, 13, 14, 200].map((n) => rainStage(n).n)).toEqual([0, 0, 1, 1, 2, 2]);
    expect([0, 3, 6, 10, 14, 200].map((n) => rainStage(n).done)).toEqual([0, 0.5, 0, 0.5, 1, 1]);
    const rand = seeded(9);
    let rain = newRain();
    while (rain.caught < 14) {
      rain = fall(rain, FRAME, rand);
      for (const { ch } of falling(rain)) expect(rainStage(rain.caught).letters).toContain(ch);
      rain = press(rain, falling(rain)[0]?.ch ?? "").rain;
    }
  });

  it("does not pay for hitting keys at random: a wrong key brings every letter down a little, but lands none", () => {
    const rand = seeded(4);
    let rain = newRain();
    while (!falling(rain).length) rain = fall(rain, FRAME, rand);
    const { rain: pushed, wrong } = press(rain, "1");
    expect(wrong).toBe(falling(rain)[0]?.id);
    expect(pushed.caught).toBe(0);
    expect(falling(pushed)[0]?.y).toBeGreaterThan(falling(rain)[0]?.y ?? 1);
    for (let n = 0; n < 40; n++) rain = press(rain, "1").rain;
    expect(rain.lives).toBe(LIVES);
    expect(falling(rain)[0]?.y).toBeLessThan(1);
    expect(fall(rain, 500, rand).lives).toBe(LIVES - 1);
  });

  it("takes no key as wrong before the first letter", () => {
    expect(press(newRain(), "q")).toEqual({ rain: newRain() });
  });

  it("lands a letter under a wrong key pressed again and again: none holds it up", () => {
    const rand = seeded(6);
    let rain = newRain();
    let ms = 0;
    for (; rain.lives && ms < 60_000; ms += FRAME) rain = press(fall(rain, FRAME, rand), "1").rain;
    expect(rain.lives).toBe(0);
  });

  it("sends a gust now and then: caught, it blows the other letters up, and they fall on from there", () => {
    const rand = seeded(8);
    let rain = newRain();
    while (!rain.drops.some((d) => d.gust)) {
      rain = fall(rain, FRAME, rand);
      const low = falling(rain)[0];
      if (low && !low.gust && low.y > 0.9) rain = press(rain, low.ch).rain;
    }
    const gust = rain.drops.find((d) => d.gust);
    const others = falling(rain).filter((d) => d !== gust);
    expect(others.length).toBeGreaterThan(0);
    const low = { ...others[0], y: 0.8 } as (typeof others)[number];
    rain = press({ ...rain, drops: [low, ...(gust ? [gust] : [])] }, gust?.ch ?? "").rain;
    const at = () => rain.drops.find((d) => d.id === low.id)?.y ?? 1;
    for (let ms = 0; ms < 500; ms += FRAME) rain = fall(rain, FRAME, rand);
    expect(at()).toBeLessThan(0.45);
    const blown = at();
    for (let ms = 0; ms < 500; ms += FRAME) rain = fall(rain, FRAME, rand);
    expect(at()).toBeGreaterThan(blown);
  });

  it("gives a life back for letters caught in a row, and a wrong key begins the row again", () => {
    const drop = (ch: string) => ({ id: 1, ch, y: 0.1, ms: 5000 });
    let rain: Rain = { ...newRain(), lives: LIVES - 1 };
    const caught = (n: number) => {
      for (let i = 0; i < n; i++) rain = press({ ...rain, drops: [drop("a")] }, "a").rain;
    };
    caught(RAIN_HEAL - 1);
    expect(rain.lives).toBe(LIVES - 1);
    rain = press({ ...rain, drops: [drop("a")] }, "q").rain;
    caught(RAIN_HEAL - 1);
    expect(rain.lives).toBe(LIVES - 1);
    caught(1);
    expect(rain).toMatchObject({ lives: LIVES, streak: 0 });
    caught(RAIN_HEAL * 2);
    expect(rain.lives).toBe(LIVES); // never more than at the start
  });

  it("leaves a letter on its key for a moment: its key comes too late there, but is not wrong", () => {
    const rand = seeded(5);
    let rain = newRain();
    while (rain.lives === LIVES) rain = fall(rain, FRAME, rand);
    const landed = rain.drops.find((d) => d.lain !== undefined);
    expect(landed?.y).toBe(1);
    expect(press(rain, landed?.ch ?? "")).toEqual({ rain });
    for (let ms = 0; ms < 800; ms += FRAME) rain = fall(rain, FRAME, rand);
    expect(rain.drops).not.toContainEqual(expect.objectContaining({ id: landed?.id }));
  });
});

describe("Blindfold", () => {
  it("shows two letters ahead, never one of the last three again", () => {
    const rand = seeded(11);
    let blind = newBlind(rand);
    let all = blind.ask;
    for (let n = 0; n < 200; n++) {
      expect(blind.next).toHaveLength(2);
      const [soon] = blind.next;
      blind = find(blind, blind.ask, rand);
      expect(blind.ask).toBe(soon);
      expect(all.slice(-3)).not.toContain(blind.ask);
      all += blind.ask;
    }
  });

  const right = (blind: Blind, rand: () => number) => find(blind, blind.ask, rand);

  it("takes every letter found off the board, until none is left", () => {
    const rand = seeded(6);
    let blind = newBlind(rand);
    expect(blind.blank).toBe("asdfjkl");
    for (let n = 1; n <= 300; n++) {
      const { ask } = blind;
      blind = right(blind, rand);
      expect(blind.found).toBe(n);
      expect(blind.blank).toContain(ask);
    }
    expect([...blind.blank].sort().join("")).toBe("abcdefghijklmnopqrstuvwxyz");
  });

  it("asks for no letter again before three others", () => {
    const rand = seeded(7);
    let blind = newBlind(rand);
    const asked = [blind.ask];
    for (let n = 0; n < 300; n++) {
      blind = right(blind, rand);
      expect(asked.slice(-3)).not.toContain(blind.ask);
      asked.push(blind.ask);
    }
  });

  it("after a wrong key shows the letter, waits for it and does not count it", () => {
    const rand = seeded(8);
    let blind = newBlind(rand);
    while (!blind.blank.includes(blind.ask)) blind = right(blind, rand);
    const { ask, found } = blind;
    blind = find(blind, "1", rand);
    expect(blind).toMatchObject({ ask, found, shown: true });
    expect(blind.blank).not.toContain(ask);
    blind = find(find(blind, "2", rand), ask, rand);
    expect(blind).toMatchObject({ found, shown: false });
    expect(blind.ask).not.toBe(ask);
    expect(blind.blank).not.toContain(ask);
    expect(blind.missed).toBe(ask);
  });

  it("shows a letter that was looked for too long, and does not count it", () => {
    const rand = seeded(9);
    let blind = newBlind(rand);
    while (!blind.blank.includes(blind.ask)) blind = right(blind, rand);
    const { ask, found } = blind;
    blind = show(blind);
    expect(blind).toMatchObject({ ask, found, shown: true, missed: ask });
    expect(blind.blank).not.toContain(ask);
    expect(right(blind, rand)).toMatchObject({ found, shown: false, missed: ask });
  });
});
