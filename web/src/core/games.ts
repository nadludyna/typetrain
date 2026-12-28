// The rules of the mini-games of Basics: what each one asks for, how it gets harder and what ends it. Nothing here draws
// or reads the clock: the screens in screens/basics/ do, and give the time in as ms.

import { LETTERS, pick, type Rand } from "./basics";

/** Game is one mini-game: a chain of keys repeated from memory; letters that fall onto their keys; keys found on a board
 * that loses its letters. */
export type Game = "echo" | "rain" | "blind";

export const GAMES: readonly Game[] = ["echo", "rain", "blind"];

/** Records is the best score of each game, 0 for none. Only the browser keeps them. */
export type Records = Record<Game, number>;

/** recordsOf reads the records the browser kept; what cannot be a score is no record. */
export function recordsOf(kept: unknown): Records {
  const has = new Map<string, unknown>(typeof kept === "object" && kept ? Object.entries(kept) : []);
  const score = (game: Game) => {
    const n = has.get(game);
    return Number.isSafeInteger(n) && Number(n) > 0 ? Number(n) : 0;
  };
  return { echo: score("echo"), rain: score("rain"), blind: score("blind") };
}

const HOME_ROW = "asdfjkl";
const TOP_ROW = "qweruiop";

/** the mistakes that end Memory, and the letters missed that end Rain */
export const LIVES = 3;

/** Stage is a part of a game with its own letters. Memory and Rain have three: the home row, then the row above it too,
 * then every letter. */
export interface Stage {
  /** 0 for the first */
  n: number;
  /** the letters it asks for */
  letters: string;
  /** how much of it is done, 0 to 1; 1 in the last one, which has no end */
  done: number;
}

/** stageAt finds the stage at a count, where the first two end at the counts `ends`. */
function stageAt(count: number, ends: readonly [number, number]): Stage {
  const [first, second] = ends;
  if (count < first) return { n: 0, letters: HOME_ROW, done: count / first };
  if (count < second) return { n: 1, letters: HOME_ROW + TOP_ROW, done: (count - first) / (second - first) };
  return { n: 2, letters: LETTERS, done: 1 };
}

/** added gives the letters with one more, each of them once. */
const added = (letters: string, ch: string) => (letters.includes(ch) ? letters : letters + ch);

// --- Memory: the chain ---

const CHAIN = 3; // keys in the first chain
const FINGERS = ["qaz", "wsx", "edc", "rfvtgb", "yhnujm", "ik", "ol", "p"];
const SHOW_MS = 640;
const SHOW_LEAST_MS = 500; // no faster: two lights a second at most

/** echoStage is the stage of a chain of so many keys. */
export const echoStage = (length: number): Stage => stageAt(length, [6, 9]);

/** longer adds a key to the chain, or makes the first one. The new key is another finger's than the one before it: the
 * same key twice in a row would look like one light. */
export function longer(chain: string, rand: Rand = Math.random): string {
  let out = chain;
  do {
    const last = out.at(-1) ?? "";
    const { letters } = echoStage(out.length + 1);
    const fingers = FINGERS.filter((keys) => !last || !keys.includes(last))
      .map((keys) => [...keys].filter((ch) => letters.includes(ch)))
      .filter((keys) => keys.length);
    out += pick(pick(fingers, rand), rand);
  } while (out.length < CHAIN);
  return out;
}

/** showMs is how long each key of a chain is shown: a long chain goes a little faster. */
export const showMs = (length: number): number => Math.max(SHOW_LEAST_MS, SHOW_MS - (length - CHAIN) * 20);

// --- Rain: the falling letters ---

const FIRST_MS = 600; // until the first letter
const EMPTY_MS = 300; // until the next one when none is falling: whoever is fast does not wait
const LAIN_MS = 700; // a letter that nobody caught lies on its key for this long
const PUSH = 0.07; // how much of its way every letter falls at once after a wrong key
const PUSHED_TO = 0.98; // and no further: only time lands a letter

export interface Drop {
  id: number;
  ch: string;
  /** how much of the way to its key is behind it, 0 to 1 */
  y: number;
  /** ms the whole way takes */
  ms: number;
  /** ms since it landed on its key, not caught; none while it falls */
  lain?: number;
}

export interface Rain {
  drops: Drop[];
  caught: number;
  lives: number;
  /** ms until the next letter */
  wait: number;
  /** the letters so far: each one's id */
  made: number;
  /** the letters that landed, each once */
  missed: string;
}

export const newRain = (): Rain => ({ drops: [], caught: 0, lives: LIVES, wait: FIRST_MS, made: 0, missed: "" });

/** fallMs is how long a letter falls, and gapMs how long until the next one, after so many caught. In the end a letter
 * lands before a person can read it and press its key, so every game ends. No more than three come in a second: more
 * would flicker. */
export const fallMs = (caught: number): number => Math.max(300, 7000 / (1 + caught / 28));
export const gapMs = (caught: number): number => Math.max(334, 3000 / (1 + caught / 18));

/** rainStage is the stage after so many letters caught. */
export const rainStage = (caught: number): Stage => stageAt(caught, [6, 14]);

/** falling is the letters that can still be caught, the lowest first. */
export const falling = (rain: Rain): Drop[] => rain.drops.filter((d) => d.lain === undefined).sort((a, b) => b.y - a.y);

/** fall moves the rain on by so many ms. A letter that reaches its key takes a life. */
export function fall(rain: Rain, ms: number, rand: Rand = Math.random): Rain {
  let { lives, wait, made, missed } = rain;
  const drops: Drop[] = [];
  for (const d of rain.drops) {
    if (d.lain !== undefined) {
      if (d.lain + ms < LAIN_MS) drops.push({ ...d, lain: d.lain + ms });
      continue;
    }
    const y = d.y + ms / d.ms;
    if (y < 1) drops.push({ ...d, y });
    else {
      drops.push({ ...d, y: 1, lain: 0 });
      lives = Math.max(0, lives - 1);
      missed = added(missed, d.ch);
    }
  }
  wait -= ms;
  if (!drops.some((d) => d.lain === undefined)) wait = Math.min(wait, EMPTY_MS);
  if (wait <= 0 && lives) {
    const free = [...rainStage(rain.caught).letters].filter((ch) => !drops.some((d) => d.ch === ch));
    drops.push({ id: made, ch: pick(free, rand), y: 0, ms: fallMs(rain.caught) });
    made++;
    wait = gapMs(rain.caught);
  }
  return { drops, caught: rain.caught, lives, wait, made, missed };
}

/** press catches the falling letter of a key. A key with none is wrong: it lets every letter fall a little at once, as
 * hitting all the keys at random must not pay, and is written on the lowest one, whose id is `wrong`. The key of a letter
 * that has just landed comes too late, which has cost a life already. */
export function press(rain: Rain, ch: string): { rain: Rain; wrong?: number } {
  const [lowest] = falling(rain);
  const hit = rain.drops.find((d) => d.ch === ch);
  if (!lowest || hit?.lain !== undefined) return { rain };
  if (hit) return { rain: { ...rain, drops: rain.drops.filter((d) => d !== hit), caught: rain.caught + 1 } };
  const drops = rain.drops.map((d) =>
    d.lain === undefined ? { ...d, y: Math.max(d.y, Math.min(PUSHED_TO, d.y + PUSH)) } : d,
  );
  return { rain: { ...rain, drops }, wrong: lowest.id };
}

// --- Blindfold: the board that loses its letters ---

export const BLIND_MS = 60_000;
export const HINT_MS = 4000; // a letter not found for this long is shown on the board
const FROM_BLANK = 0.65; // how often the letter asked for is one that the board does not show
const APART = 3; // letters between two of the same

export interface Blind {
  /** the letter to find */
  ask: string;
  /** the keys without their letters */
  blank: string;
  /** the letters found at the first try */
  found: number;
  /** the letters asked for last */
  before: string;
  /** the board shows where this one is, after a wrong key or a long wait, and it does not count */
  shown: boolean;
  /** the letters that had to be shown, each once */
  missed: string;
}

/** newBlind starts with the home row blank: its keys are known from the steps. */
export const newBlind = (rand: Rand = Math.random): Blind =>
  asks({ ask: "", blank: HOME_ROW, found: 0, before: "", shown: false, missed: "" }, rand);

/** asks picks the next letter to find. */
function asks(blind: Blind, rand: Rand): Blind {
  const before = (blind.before + blind.ask).slice(-APART);
  const free = [...LETTERS].filter((ch) => !before.includes(ch));
  const blank = free.filter((ch) => blind.blank.includes(ch));
  const plain = free.filter((ch) => !blind.blank.includes(ch));
  const from = !plain.length || (blank.length && rand() < FROM_BLANK) ? blank : plain;
  return { ...blind, ask: pick(from, rand), before, shown: false };
}

/** show brings the letter asked for back to the board. It is asked for until its key is pressed, and does not count. */
export const show = (blind: Blind): Blind => ({
  ...blind,
  blank: blind.blank.replace(blind.ask, ""),
  shown: true,
  missed: added(blind.missed, blind.ask),
});

/** find takes a key press. The right key counts at the first try, and its letter leaves the board. A wrong one shows
 * where the letter is. */
export function find(blind: Blind, ch: string, rand: Rand = Math.random): Blind {
  if (ch !== blind.ask) return show(blind);
  if (blind.shown) return asks(blind, rand);
  return asks({ ...blind, blank: added(blind.blank, ch), found: blind.found + 1 }, rand);
}
