// What the whole page shares: the mode, the choices kept in the browser,
// the layout and each mode's stats. One object, so any part can read it and
// Svelte redraws exactly what reads a changed field.

import type { Layout, LearnStats, PracticeStats } from "./api-types";
import { keep, kept, keptOneOf, keptRecord } from "./stored";
import { type Lang, storedLang, useLang } from "./texts.svelte";

export { keep };

export type Mode = "learn" | "practice";
export type Screen = "welcome" | Mode;
/** SCREENS is the modes in the header's order: alt+1 opens the first. */
export const SCREENS: Screen[] = ["welcome", "learn", "practice"];
export type Kind = "" | "sprint";
const KINDS: Kind[] = ["", "sprint"];
/** How hard Practice takes a mistake: "" never ends a round, the others end it at their mistake limit. */
export type Hardness = "" | "expert" | "master";
export const HARDNESS: Hardness[] = ["", "expert", "master"];
type Theme = "dark" | "light";

/** storedScreen is the screen open last time, else the first. */
function storedScreen(): Screen {
  return keptOneOf("screen", SCREENS, "welcome");
}

class State {
  screen = $state<Screen>(storedScreen());
  layout = $state<Layout | null>(null);
  learn = $state<LearnStats | null>(null);
  /** learnFocus: the letter Learn's words lean on this round, as the server picked it */
  learnFocus = $state("");
  /** learnPick: the open letter the typist picked on the board to practice, "" while Learn chooses */
  learnPick = $state<string>(kept("learnPick", ""));
  practice = $state<PracticeStats | null>(null);
  statsOpen = $state(false);
  /** guideOpen: how the site teaches stands in the screen's place, as the stats do */
  guideOpen = $state(false);

  /** hasKeys: a key was pressed in this visit, so there is a keyboard to type on (core/phone.svelte.ts) */
  hasKeys = $state(false);

  /** keyboard: shown in each mode: the board is where each mode keeps its progress */
  keyboard = $state<Record<Mode, boolean>>(keptRecord("keyboard", { learn: true, practice: true }));
  /** kind: the kind of round of each mode; Learn has only the usual one. */
  kind = $state<Record<Mode, Kind>>(keptRecord("kind", { learn: "", practice: "" }, KINDS));
  /** difficulty: Practice's, over any kind of round */
  difficulty = $state<Hardness>(keptOneOf("difficulty", HARDNESS, ""));
  level = $state<number>(kept("level", 1)); // Practice's word level, 1..
  /** sprint: how many seconds a sprint is; 0 until picked: the first the server offers */
  sprint = $state<number>(kept("sprint", 0));
  checkedIn = $state<boolean>(kept("checkedIn", false)); // the first visit's question is answered
  offered = $state<boolean>(kept("offered", false)); // Learn has said once that the typist types already
  theme = $state<Theme>(kept("theme", "dark"));
  /** lang: the language of the site */
  lang = $state<Lang>(storedLang());

  constructor() {
    // the language may come from the browser, never chosen: the page says which it speaks
    if (typeof document !== "undefined") document.documentElement.lang = this.lang;
  }
  /** lastRound: a round's numbers stand over the next round's text (not opened), so the footer names the keys that go on from them */
  lastRound = $state(false);
  /** resultOpen: a round's whole result is open in its place, so the footer names the keys that leave it */
  resultOpen = $state(false);
  /** firstText: a mode's first round has come (or failed to): until then its screen stays out of sight, so it comes
   * in whole and not as an empty frame while the answer is on its way (the program loading, on GitHub Pages) */
  firstText = $state(false);
  /** replaced: counts the times each mode's data was replaced (import, restart, reset), so its round is made again from it */
  replaced = $state({ learn: 0, practice: 0 });
  /** focus: a round is being typed: the controls are hidden until a pause, the end of the round or a mouse move */
  focus = $state(false);
  /** calm: the page around the text is faded, as a round is typed and nothing is open over it. App.svelte sets it, twice
   * a second at most */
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
  }

  /** pickLetter makes Learn's rounds lean on a letter; the same letter again gives the choice back to Learn.
   * Picked in the stats, the letter is practised at once: the stats close on its new round. */
  pickLetter(letter: string) {
    this.setPick(this.learnPick === letter ? "" : letter);
    this.statsOpen = false;
  }

  /** setPick sets the letter picked, "" for none. */
  setPick(letter: string) {
    this.learnPick = letter;
    keep("learnPick", letter);
  }

  /** toggleStats opens the stats, or closes them. The guide stands in the same place, so it closes. */
  toggleStats() {
    this.guideOpen = false;
    this.statsOpen = !this.statsOpen;
  }

  /** toggleGuide opens the guide, or closes it. The stats stand in the same place, so they close. */
  toggleGuide() {
    this.statsOpen = false;
    this.guideOpen = !this.guideOpen;
  }

  go(screen: Screen) {
    this.screen = screen;
    this.statsOpen = false;
    this.guideOpen = false;
    keep("screen", screen);
  }

  /** choose is the typist picking a mode in the header: the first visit's question, which asks where to start, gives
   * way to it unanswered, so Learn keeps its first letters */
  choose(screen: Screen) {
    this.checkedIn = true;
    keep("checkedIn", true);
    this.go(screen);
  }
}

export const app = new State();
