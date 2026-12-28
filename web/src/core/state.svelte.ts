// What the whole page shares: the mode, the choices kept in the browser,
// the layout and each mode's stats. One object, so any part can read it and
// Svelte redraws exactly what reads a changed field.

import type { Layout, LearnStats, Portions, PracticeStats } from "./api-types";
import { keep, kept, keptOneOf } from "./stored";
import { type Lang, storedLang, useLang } from "./texts.svelte";

export type Mode = "learn" | "practice";
export type Screen = "basics" | Mode;
/** SCREENS is the modes in the header's order: alt+1 opens the first. */
export const SCREENS: Screen[] = ["basics", "learn", "practice"];
export type Kind = "" | "sprint";
const KINDS: Kind[] = ["", "sprint"];
/** How many words a usual round of Practice may have; each is one of the Lengths in internal/config. */
export const ROUNDS = [15, 30, 60];
type Theme = "dark" | "light";

class State {
  screen = $state<Screen>(keptOneOf("screen", SCREENS, "basics"));
  /** setting: the settings of the mode's round are open, on the back of the board (modes/modes.ts, Settings) */
  setting = $state(false);

  // what the server says, replaced whole and never changed in place: a change inside would not redraw the page
  layout = $state.raw<Layout | null>(null);
  learn = $state.raw<LearnStats | null>(null);
  practice = $state.raw<PracticeStats | null>(null);

  /** leans: what the words of each mode's round lean on, as the server picked it: Learn's letter and the slow pairs */
  leans = $state<Record<Mode, Pick<Portions, "focus" | "pairs">>>({
    learn: { focus: "", pairs: [] },
    practice: { focus: "", pairs: [] },
  });
  /** learnPick: the open letter the typist picked on the board to practice, "" while Learn chooses */
  learnPick = $state<string>(kept("learnPick", ""));

  /** hasKeys: a key was pressed in this visit, so there is a keyboard to type on (core/phone.svelte.ts) */
  hasKeys = $state(false);

  /** keyboard: shown in each mode: the board is where each mode keeps its progress */
  keyboard = $state<Record<Mode, boolean>>({ learn: true, practice: true, ...kept("keyboard", {}) });
  /** kind: Practice's kind of round; Learn has only the usual one */
  kind = $state<Kind>(keptOneOf("kind", KINDS, ""));
  level = $state<number>(kept("level", 1)); // Practice's word level, 1..
  /** sprint: how many seconds a sprint is; 0 until picked: the first the server offers */
  sprint = $state<number>(kept("sprint", 0));
  /** words: how many words a usual round of Practice has */
  words = $state<number>(keptOneOf("words", ROUNDS, 30));

  checkedIn = $state<boolean>(kept("checkedIn", false)); // the first visit's question is answered
  offered = $state<boolean>(kept("offered", false)); // Learn has said once that the typist types already
  theme = $state<Theme>(kept("theme", "dark"));
  /** lang: the language of the site */
  lang = $state<Lang>(storedLang());

  constructor() {
    // the language may come from the browser, never chosen: the page says which it speaks
    if (typeof document !== "undefined") document.documentElement.lang = this.lang;
  }
  /** firstText: a mode's first round has come (or failed to): until then its screen stays out of sight, so it comes
   * in whole and not as an empty frame while the answer is on its way (the program loading, on GitHub Pages) */
  firstText = $state(false);
  /** resetting: the reset's question is open or being carried out (ui/Reset.svelte), so the round on the screen stops */
  resetting = $state(false);

  /** replaced: counts the times each mode's data was replaced (import, reset), so its round is made again from it, and
   * Basics begins again */
  replaced = $state({ basics: 0, learn: 0, practice: 0 });
  /** focus: a round is being typed, until a pause, the end of the round or a mouse move */
  focus = $state(false);
  /** calm: a round is typed. App.svelte sets it, twice a second at most */
  calm = $state(false);
  /** liveLetters: the presses of each letter that its saved level does not count yet, [right, all] */
  liveLetters = $state<Record<string, [number, number]>>({});
  /** streak: the words of Learn typed one after another without a mistake, and the most there ever were; only the browser
   * keeps them */
  streak = $state({ now: 0, best: kept("streak", 0) });

  /** asking: the first visit's question, before any mode, sends the typist to their own stretch: it stands in the
   * screen's place while nothing is typed yet in Learn or Practice and it is not answered */
  get asking() {
    return !this.checkedIn && this.learn?.history.count === 0 && this.practice?.history.count === 0;
  }

  /** unsure: not answered, and the stats that say whether to ask are not here yet: no screen is shown meanwhile */
  get unsure() {
    return !this.checkedIn && (!this.learn || !this.practice);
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

  /** pickLetter makes Learn's rounds lean on a letter; the same letter again gives the choice back to Learn. */
  pickLetter(letter: string) {
    this.setPick(this.learnPick === letter ? "" : letter);
  }

  /** addStreak counts one more word typed without a mistake. */
  addStreak() {
    this.streak.now++;
    if (this.streak.now <= this.streak.best) return;
    this.streak.best = this.streak.now;
    keep("streak", this.streak.best);
  }

  /** resetStreak forgets the most words too. */
  resetStreak() {
    this.streak = { now: 0, best: 0 };
    keep("streak", 0);
  }

  /** setPick sets the letter picked, "" for none. */
  setPick(letter: string) {
    this.learnPick = letter;
    keep("learnPick", letter);
  }

  go(screen: Screen) {
    this.screen = screen;
    this.setting = false;
    keep("screen", screen);
  }

  /** choose is the typist picking where to go, in the first visit's question or in the header: the question does not come
   * again. Picked in the header it stays unanswered, so Learn keeps its first letters */
  choose(screen: Screen) {
    this.checkedIn = true;
    keep("checkedIn", true);
    this.go(screen);
  }
}

export const app = new State();
