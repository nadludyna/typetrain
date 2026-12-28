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

// --- Memory: the chain ---

const CHAIN = 3; // keys in the first chain
const FINGERS = ["qaz", "wsx", "edc", "rfvtgb", "yhnujm", "ik", "ol", "p"];
const SHOW_MS = 640;
const SHOW_LEAST_MS = 500; // no faster: two lights a second at most

/** longer adds a key to the chain, or makes the first one. The new key is another finger's than the one before it: the
 * same key twice in a row would look like one light. */
export function longer(chain: string, rand: Rand = Math.random): string {
  let out = chain;
  do {
    const last = out.at(-1) ?? "";
    const fingers = FINGERS.filter((keys) => !last || !keys.includes(last));
    out += pick([...pick(fingers, rand)], rand);
  } while (out.length < CHAIN);
  return out;
}

/** showMs is how long each key of a chain is shown: a long chain goes a little faster. */
export const showMs = (length: number): number => Math.max(SHOW_LEAST_MS, SHOW_MS - (length - CHAIN) * 20);

// --- Rain: the falling letters ---

export const LIVES = 3;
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
}

export const newRain = (): Rain => ({ drops: [], caught: 0, lives: LIVES, wait: FIRST_MS, made: 0 });

/** fallMs is how long a letter falls, and gapMs how long until the next one, after so many caught. In the end a letter
 * lands before a person can read it and press its key, so every game ends. No more than three come in a second: more
 * would flicker. */
export const fallMs = (caught: number): number => Math.max(300, 7000 / (1 + caught / 28));
export const gapMs = (caught: number): number => Math.max(334, 3000 / (1 + caught / 18));

/** rainLetters are the letters that may fall: the home row first, then the row above it, then all. */
const rainLetters = (caught: number) => (caught < 6 ? HOME_ROW : caught < 14 ? HOME_ROW + TOP_ROW : LETTERS);

/** falling is the letters that can still be caught, the lowest first. */
export const falling = (rain: Rain): Drop[] => rain.drops.filter((d) => d.lain === undefined).sort((a, b) => b.y - a.y);

/** fall moves the rain on by so many ms. A letter that reaches its key takes a life. */
export function fall(rain: Rain, ms: number, rand: Rand = Math.random): Rain {
  let { lives, wait, made } = rain;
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
    }
  }
  wait -= ms;
  if (!drops.some((d) => d.lain === undefined)) wait = Math.min(wait, EMPTY_MS);
  if (wait <= 0 && lives) {
    const free = [...rainLetters(rain.caught)].filter((ch) => !drops.some((d) => d.ch === ch));
    drops.push({ id: made, ch: pick(free, rand), y: 0, ms: fallMs(rain.caught) });
    made++;
    wait = gapMs(rain.caught);
  }
  return { drops, caught: rain.caught, lives, wait, made };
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
  /** a wrong key was pressed for this one: the board shows where it is, and it does not count */
  shown: boolean;
}

/** newBlind starts with the home row blank: its keys are known from the steps. */
export const newBlind = (rand: Rand = Math.random): Blind =>
  asks({ ask: "", blank: HOME_ROW, found: 0, before: "", shown: false }, rand);

/** asks picks the next letter to find. */
function asks(blind: Blind, rand: Rand): Blind {
  const before = (blind.before + blind.ask).slice(-APART);
  const free = [...LETTERS].filter((ch) => !before.includes(ch));
  const blank = free.filter((ch) => blind.blank.includes(ch));
  const plain = free.filter((ch) => !blind.blank.includes(ch));
  const from = !plain.length || (blank.length && rand() < FROM_BLANK) ? blank : plain;
  return { ...blind, ask: pick(from, rand), before, shown: false };
}

/** find takes a key press. The right key counts at the first try, and its letter leaves the board. A wrong one brings the
 * letter back to the board, and it is asked for until its key is pressed. */
export function find(blind: Blind, ch: string, rand: Rand = Math.random): Blind {
  if (ch !== blind.ask) return { ...blind, blank: blind.blank.replace(blind.ask, ""), shown: true };
  if (blind.shown) return asks(blind, rand);
  const blank = blind.blank.includes(ch) ? blind.blank : blind.blank + ch;
  return asks({ ...blind, blank, found: blind.found + 1 }, rand);
}
