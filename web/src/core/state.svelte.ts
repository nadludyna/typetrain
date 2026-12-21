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
export type Kind = "" | "sprint";
export const KINDS: Kind[] = ["", "sprint"];
/** How hard Reinforce takes a mistake: "" never ends a round, the others end it at their mistake limit. */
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
  /** learnPick: the open letter the typist picked on Learn's line to practise, "" while Learn chooses */
  learnPick = $state<string>(kept("learnPick", ""));
  reinforce = $state<ReinforceStats | null>(null);
  statsOpen = $state(false);
  /** guideOpen: how the site teaches stands in the screen's place, as the stats do */
  guideOpen = $state(false);

  /** hasKeys: a key was pressed in this visit, so there is a keyboard to type on (core/phone.svelte.ts) */
  hasKeys = $state(false);

  /** keyboard: shown in each mode: the board is where each mode keeps its progress */
  keyboard = $state<Record<Mode, boolean>>(keptRecord("keyboard", { learn: true, reinforce: true }));
  /** kind: the kind of round of each mode; Learn has only the usual one. */
  kind = $state<Record<Mode, Kind>>(keptRecord("kind", { learn: "", reinforce: "" }, KINDS));
  /** difficulty: Reinforce's, over any kind of round */
  difficulty = $state<Hardness>(keptOneOf("difficulty", HARDNESS, ""));
  level = $state<number>(kept("level", 1)); // Reinforce's word level, 1..
  /** sprint: how many seconds a sprint is; 0 until picked: the first the server offers */
  sprint = $state<number>(kept("sprint", 0));
  checkedIn = $state<boolean>(kept("checkedIn", false)); // the first visit's question is answered
  welcomed = $state<boolean>(kept("welcomed", false));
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
  /** speedGoalHit: the result on the page is of a round at Reinforce's speed goal or faster (its line marks the goal) */
  speedGoalHit = $state(false);
  /** firstText: a mode's first round has come (or failed to): until then its screen stays out of sight, so it comes
   * in whole and not as an empty frame while the answer is on its way (the program loading, on GitHub Pages) */
  firstText = $state(false);
  /** replaced: counts the times the data was replaced (import, restart, reset), so the round in front of you is made again from it */
  replaced = $state(0);
  /** focus: a round is being typed, so all but the text steps back; a pause, the round's end or the mouse brings it back */
  focus = $state(false);
  /** liveLetters: this round's presses of each letter, [right, all] */
  liveLetters = $state<Record<string, [number, number]>>({});

  /** asking: the first visit's question, before any mode, sends the typist to their own stretch: it stands in the
   * screen's place while nothing is typed yet in Learn or Reinforce and it is not answered */
  get asking() {
    return !this.checkedIn && this.learn?.history.count === 0 && this.reinforce?.history.count === 0;
  }

  /** unsure: not answered, and the stats that say whether to ask are not here yet: no screen is shown meanwhile */
  get unsure() {
    return !this.checkedIn && (!this.learn || !this.reinforce);
  }

  /** calm: the page around the text fades while you type and nothing else is open */
  get calm() {
    return this.focus && !this.statsOpen && !this.guideOpen;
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
    this.learnPick = this.learnPick === letter ? "" : letter;
    keep("learnPick", this.learnPick);
  }

  go(screen: Screen) {
    this.screen = screen;
    this.statsOpen = false;
    this.guideOpen = false;
    keep("screen", screen);
  }

  /** choose is the typist picking a mode at the top: the first visit's question, which asks where to start, gives
   * way to it unanswered, so Learn keeps its first letters */
  choose(screen: Screen) {
    this.checkedIn = true;
    keep("checkedIn", true);
    this.go(screen);
  }
}

export const app = new State();
