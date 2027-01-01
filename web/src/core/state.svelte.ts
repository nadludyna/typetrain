// What the whole page shares: where the typist is on the path, the choices kept in the browser,
// the layout and each mode's stats. One object, so any part can read it and
// Svelte redraws exactly what reads a changed field.

import type { Layout, LearnStats, Overview, PracticeStats } from "./api-types";
import type { Progress } from "./basics";
import { keep, kept, keptOneOf } from "./stored";

export type Mode = "learn" | "practice";
/** Stage is a part of the path. The site leads from one to the next; the typist does not switch between them. */
export type Stage = "basics" | Mode;
/** PATH is the stages in their order. */
export const PATH: Stage[] = ["basics", "learn", "practice"];
/** Screen is what is open: the stage, or Progress, which is beside the path. */
export type Screen = Stage | "progress";
const SCREENS: Screen[] = [...PATH, "progress"];
type Theme = "dark" | "light";

class State {
  screen = $state<Screen>(keptOneOf("screen", SCREENS, "basics"));
  /** stage: where the typist is on the path, also while Progress is open */
  stage = $state<Stage>(keptOneOf("screen", PATH, keptOneOf("stage", PATH, "basics")));

  /** intro: the stage whose intro is not past yet (screens/Intro.svelte) */
  private intro = $state<Stage | "">(keptOneOf("intro", [...PATH, ""], ""));

  // what the server says, replaced whole and never changed in place: a change inside would not redraw the page
  layout = $state.raw<Layout | null>(null);
  learn = $state.raw<LearnStats | null>(null);
  practice = $state.raw<PracticeStats | null>(null);
  /** what Progress shows, as it was when it was last open */
  overview = $state.raw<Overview | null>(null);

  /** basics: how far Basics has come, as the browser keeps it: progressOf (core/basics.ts) reads it */
  basics = $state.raw<unknown>(kept("basics", null));

  /** hasKeys: a key was pressed in this visit, so there is a keyboard to type on (core/phone.svelte.ts) */
  hasKeys = $state(false);

  checkedIn = $state<boolean>(kept("checkedIn", false)); // the first visit's question is answered
  theme = $state<Theme>(kept("theme", "dark"));
  /** firstText: a mode's first round has come (or failed to): until then its screen stays out of sight, so it comes
   * in whole and not as an empty frame while the answer is on its way (the program loading, on GitHub Pages) */
  firstText = $state(false);
  /** resetting: the reset's question is open or being carried out (ui/Reset.svelte), so the round on the screen stops */
  resetting = $state(false);

  /** replaced: counts the times each mode's data was replaced (a reset), so its round is made again from it, and
   * Basics begins again */
  replaced = $state({ basics: 0, learn: 0, practice: 0 });
  /** focus: a round is being typed, until a pause, the end of the round or a mouse move */
  focus = $state(false);
  /** asking: the first visit's question, before any mode, sends the typist to their own stretch: it stands in the
   * screen's place while nothing is typed yet in Learn or Practice and it is not answered */
  get asking() {
    return !this.checkedIn && this.learn?.history.count === 0 && this.practice?.history.count === 0;
  }

  /** unsure: not answered, and the stats that say whether to ask are not here yet: no screen is shown meanwhile */
  get unsure() {
    return !this.checkedIn && (!this.learn || !this.practice);
  }

  /** introducing: what comes stands in the screen's place, before the first round of the stage */
  get introducing() {
    return this.screen === this.intro;
  }

  setTheme(theme: Theme) {
    this.theme = theme;
    keep("theme", theme);
    document.documentElement.dataset.theme = theme;
  }

  /** setBasics keeps how far Basics has come, null for nothing done. */
  setBasics(progress: Progress | null) {
    this.basics = progress;
    keep("basics", progress);
  }

  /** go opens a stage of the path, or Progress. The browser's way back leads out of Progress and into it again, never to
   * an earlier stage (App.svelte). */
  go(screen: Screen) {
    const beside = screen === "progress";
    if (beside !== (this.screen === "progress") && typeof history !== "undefined") history.pushState({ beside }, "");
    this.show(screen);
  }

  show(screen: Screen) {
    this.screen = screen;
    keep("screen", screen);
    if (screen === "progress") return;
    this.stage = screen;
    keep("stage", screen);
  }

  /** begin is the answer to the first visit's question: the stage to start from. */
  begin(stage: Stage) {
    this.checkedIn = true;
    keep("checkedIn", true);
    this.next(stage);
  }

  /** next goes on to a stage for the first time: its intro comes before it. */
  next(stage: Stage) {
    this.setIntro(stage);
    this.go(stage);
  }

  /** start ends the intro: the stage begins. */
  start() {
    this.setIntro("");
  }

  private setIntro(stage: Stage | "") {
    this.intro = stage;
    keep("intro", stage);
  }

  /** again is the path from its start, with the first visit's question: everything was reset. */
  again() {
    this.checkedIn = false;
    keep("checkedIn", false);
    this.setIntro("");
    this.go("basics");
  }

  /** settle moves the typist to where the stats say they are: past Learn once every letter is learnt, and, if they come
   * from a version with modes to choose from, to the furthest one they have typed in. */
  settle() {
    let to = this.stage;
    if (to === "basics" && kept("stage", null) === null)
      to = this.practice?.history.count ? "practice" : this.learn?.history.count ? "learn" : to;
    if (to === "learn" && this.learn?.letters.length && this.learn.letters.every((l) => l.done)) to = "practice";
    if (to === this.stage) return;
    const open = this.screen;
    this.show(to);
    if (open === "progress") this.show(open);
  }
}

export const app = new State();
