// What the whole page shares: the mode, the choices kept in the browser,
// the layout and each mode's stats. One object, so any part can read it and
// Svelte redraws exactly what reads a changed field.

import type { Layout, LearnStats, ReinforceStats } from "./api-types";
import { keep, kept, keptOneOf, keptRecord } from "./stored";
import { type Lang, storedLang, useLang } from "./texts.svelte";

export { keep };

export type Mode = "learn" | "reinforce";
export type Screen = "welcome" | Mode;
/** SCREENS is the modes in the header's order: alt+1 opens the first. */
export const SCREENS: Screen[] = ["welcome", "learn", "reinforce"];
export type Kind = "" | "weak" | "sprint";
const KINDS: Kind[] = ["", "weak", "sprint"];
/** How hard Reinforce takes a mistake: "" never ends a round, the others end it at their mistake limit. */
export type Hardness = "" | "expert" | "master";
export const HARDNESS: Hardness[] = ["", "expert", "master"];
type Theme = "dark" | "light";
/** GOALS: the daily goals to pick from, in minutes; 0 is none */
export const GOALS = [0, 5, 10, 15, 20, 30, 45, 60];

// The screen of Freetype, a mode merged into Reinforce: a page left on it opens Reinforce.
const FREETYPE_SCREEN = "freetype";

/** storedScreen is the screen open last time, else the first. */
function storedScreen(): Screen {
  return kept<unknown>("screen", null) === FREETYPE_SCREEN ? "reinforce" : keptOneOf("screen", SCREENS, "welcome");
}

class State {
  screen = $state<Screen>(storedScreen());
  layout = $state<Layout | null>(null);
  learn = $state<LearnStats | null>(null);
  /** learnFocus: the letter Learn's words lean on this round, as the server picked it */
  learnFocus = $state("");
  /** learnPick: the open letter the typist picked on Learn's line to practise, "" while Learn chooses */
  learnPick = $state<string>(kept("learnPick", ""));
  reinforce = $state<ReinforceStats | null>(null);
  statsOpen = $state(false);
  settingsOpen = $state(false);

  /** hasKeys: a key was pressed in this visit, so there is a keyboard to type on (core/phone.svelte.ts) */
  hasKeys = $state(false);

  /** keyboard: shown in each mode, by default only in Learn. */
  keyboard = $state<Record<Mode, boolean>>(keptRecord("keyboard", { learn: true, reinforce: false }));
  /** kind: the kind of round of each mode; Learn has only the usual one. */
  kind = $state<Record<Mode, Kind>>(keptRecord("kind", { learn: "", reinforce: "" }, KINDS));
  /** difficulty: Reinforce's, over any kind of round */
  difficulty = $state<Hardness>(keptOneOf("difficulty", HARDNESS, ""));
  level = $state<number>(kept("level", 1)); // Reinforce's word level, 1..
  /** sprint: how many seconds a sprint is; 0 until picked: the first the server offers */
  sprint = $state<number>(kept("sprint", 0));
  checkedIn = $state<boolean>(kept("checkedIn", false)); // Learn's first question is answered
  welcomed = $state<boolean>(kept("welcomed", false));
  theme = $state<Theme>(kept("theme", "dark"));
  /** lang: the language of the site */
  lang = $state<Lang>(storedLang());

  constructor() {
    // the language may come from the browser, never chosen: the page says which it speaks
    if (typeof document !== "undefined") document.documentElement.lang = this.lang;
  }
  /** hands: the hands lie on the keyboard in every mode, the finger for the next key reaching to it */
  hands = $state<boolean>(kept("hands", true));
  /** colors: the keyboard wears the fingers' colours and lights the next key; off, it is just there */
  colors = $state<boolean>(kept("colors", true));
  /** glide: the caret slides to the next letter; off, it jumps there */
  glide = $state<boolean>(kept("glide", true));
  /** goal: minutes to practise a day, 0 for none; goalDay: the day it was last reached */
  goal = $state<number>(kept("goal", 15));
  goalDay = $state<string>(kept("goalDay", ""));
  goalReached = $state(false);
  /** speedGoalHit: the result on the page is of a round at Reinforce's speed goal or faster (its line marks the goal) */
  speedGoalHit = $state(false);
  /** firstText: a mode's first round has come (or failed to): until then its screen stays out of sight, so it comes
   * in whole and not as an empty frame while the answer is on its way (the program loading, on GitHub Pages) */
  firstText = $state(false);
  /** roundSeconds: the running round's time so far, so today's clock moves while you type */
  roundSeconds = $state(0);
  /** givenUp: the seconds typed on a day in rounds started anew before their end. They are not among the saved
   * rounds, and they were typed all the same: today's clock counts them. */
  givenUp = $state<number>(kept("givenUp", 0));
  givenUpDay = $state<string>(kept("givenUpDay", ""));
  /** replaced: counts the times the data was replaced (import, restart, reset), so the round in front of you is made again from it */
  replaced = $state(0);
  /** focus: a round is being typed, so all but the text steps back; a pause, the round's end or the mouse brings it back */
  focus = $state(false);
  /** liveLetters: this round's presses of each letter, [right, all] */
  liveLetters = $state<Record<string, [number, number]>>({});

  /** asking: Learn's first question stands where the text will, so there is no round and no keyboard yet */
  get asking() {
    return !this.checkedIn && this.learn?.history.count === 0;
  }

  /** calm: the page around the text fades while you type and nothing else is open */
  get calm() {
    return this.focus && !this.settingsOpen && !this.statsOpen;
  }

  setTheme(theme: Theme) {
    this.theme = theme;
    keep("theme", theme);
    document.documentElement.dataset.theme = theme;
  }

  setLang(lang: Lang) {
    useLang(lang);
    this.lang = lang;
    keep("lang", lang);
    document.documentElement.lang = lang;
  }

  toggleKeyboard(mode: Mode) {
    this.keyboard[mode] = !this.keyboard[mode];
    keep("keyboard", this.keyboard);
  }

  toggleColors() {
    this.colors = !this.colors;
    keep("colors", this.colors);
  }

  setGoal(minutes: number) {
    this.goal = minutes;
    keep("goal", minutes);
  }

  setGlide(on: boolean) {
    this.glide = on;
    keep("glide", on);
  }

  toggleHands() {
    this.hands = !this.hands;
    keep("hands", this.hands);
  }

  /** giveUp adds the time of a round that is started anew to the day's clock. */
  giveUp(seconds: number, day: string) {
    if (seconds <= 0) return;
    this.givenUp = (this.givenUpDay === day ? this.givenUp : 0) + seconds;
    this.givenUpDay = day;
    keep("givenUp", this.givenUp);
    keep("givenUpDay", day);
  }

  forgetGivenUp() {
    this.givenUp = 0;
    keep("givenUp", 0);
  }

  /** pickLetter makes Learn's rounds lean on a letter; the same letter again gives the choice back to Learn. */
  pickLetter(letter: string) {
    this.learnPick = this.learnPick === letter ? "" : letter;
    keep("learnPick", this.learnPick);
  }

  go(screen: Screen) {
    this.screen = screen;
    this.statsOpen = false;
    keep("screen", screen);
  }
}

export const app = new State();
