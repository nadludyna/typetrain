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
/** What stands in the screen's place: the stats of its mode, or how the site teaches. */
export type Over = "" | "guide" | "stats";
export type Kind = "" | "sprint";
const KINDS: Kind[] = ["", "sprint"];
/** How many words a usual round of Practice may have; each is one of the Lengths in internal/config. */
export const ROUNDS = [15, 30];
/** How hard Practice takes a mistake: "" never ends a round, the others end it at their mistake limit. */
export type Hardness = "" | "expert" | "master";
export const HARDNESS: Hardness[] = ["", "expert", "master"];
type Theme = "dark" | "light";

class State {
  screen = $state<Screen>(keptOneOf("screen", SCREENS, "basics"));
  over = $state<Over>("");
  /** setting: the settings of the mode's round are on the keys (modes/modes.ts, Settings) */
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
  /** difficulty: Practice's, over any kind of round */
  difficulty = $state<Hardness>(keptOneOf("difficulty", HARDNESS, ""));
  level = $state<number>(kept("level", 1)); // Practice's word level, 1..
  /** sprint: how many seconds a sprint is; 0 until picked: the first the server offers */
  sprint = $state<number>(kept("sprint", 0));
  /** words: how many words a usual round of Practice has */
  words = $state<number>(keptOneOf("words", ROUNDS, 30));
  /** light: Practice lights the key to press; Learn always does */
  light = $state<boolean>(keptOneOf("light", [true, false], true));
  /** keysAsked: the typist has said whether Practice needs the keyboard (modes/KeysQuestion.svelte) */
  keysAsked = $state<boolean>(kept("keysAsked", false));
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
  /** replaced: counts the times each mode's data was replaced (import, restart, reset), so its round is made again from it */
  replaced = $state({ learn: 0, practice: 0 });
  /** focus: a round is being typed, until a pause, the end of the round or a mouse move */
  focus = $state(false);
  /** calm: a round is typed and nothing is open over it. App.svelte sets it, twice a second at most */
  calm = $state(false);
  /** liveLetters: this round's presses of each letter, [right, all] */
  liveLetters = $state<Record<string, [number, number]>>({});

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
    if (mode === "practice") this.answerKeys();
  }

  /** answerKeys: the question about the keyboard does not come again. */
  answerKeys() {
    this.keysAsked = true;
    keep("keysAsked", true);
  }

  /** pickLetter makes Learn's rounds lean on a letter; the same letter again gives the choice back to Learn.
   * Picked in the stats, the letter is practised at once: the stats close on its new round. */
  pickLetter(letter: string) {
    this.setPick(this.learnPick === letter ? "" : letter);
    this.over = "";
  }

  /** setPick sets the letter picked, "" for none. */
  setPick(letter: string) {
    this.learnPick = letter;
    keep("learnPick", letter);
  }

  /** toggle opens the guide or the stats, or closes them. Basics has no stats: their button may still be on the page for
   * a moment after it was opened. */
  toggle(what: "guide" | "stats") {
    if (what === "stats" && this.screen === "basics") return;
    this.over = this.over === what ? "" : what;
  }

  /** toggleSettings turns the keys over to the settings of a round, from the stats and the guide too, or back. */
  toggleSettings() {
    this.over = "";
    this.setting = !this.setting;
  }

  go(screen: Screen) {
    this.screen = screen;
    this.over = "";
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
