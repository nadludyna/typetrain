// The table of the modes with rounds. What the typing screen shows for a mode comes from its entry here, so it never asks
// which mode it is. A new mode is a new entry.

import type { Component } from "svelte";
import { app, type Mode } from "../core/state.svelte";
import { type Caps, learnCaps, practiceCaps } from "../typing/caps";
import { checkNews, learnSource } from "./learn";
import Pace from "./Pace.svelte";
import Path from "./Path.svelte";
import { practiceSource, roundNews } from "./practice";
import RoundOptions from "./RoundOptions.svelte";
import type { LineProps, News, RoundResult } from "./result";
import Streak from "./Streak.svelte";
import type { Source } from "./source";

export interface ModeView {
  /** where the text of a round comes from */
  source: () => Source;
  /** the choices the source depends on: a changed one makes a new source and a new round */
  choices: () => unknown[];
  /** the row over the text: where the typist is, or what the rounds are made of. It stays while cards come and go */
  top: Component<{ /** the letter just opened, "" for none */ fresh: string }>;
  /** the line under the text: how the round goes */
  line: Component<LineProps>;
  /** what the keys show; `landed` is the round just finished */
  caps: (landed: RoundResult | null) => Caps;
  /** the board has no fingers' colours */
  plain?: boolean;
  /** the fingertips lie on the keys, and a key of the board hides them */
  hands?: boolean;
  /** what the last round changed, on the line under the text */
  news?: (landed: RoundResult | null) => News | null;
}

export const MODES: Record<Mode, ModeView> = {
  learn: {
    source: learnSource,
    choices: () => [app.learnPick, app.replaced.learn],
    top: Path,
    line: Streak,
    caps: learnCaps,
    hands: true,
    news: checkNews,
  },
  practice: {
    source: practiceSource,
    choices: () => [app.kind, app.level, app.sprint, app.words, app.replaced.practice],
    top: RoundOptions,
    line: Pace,
    caps: practiceCaps,
    plain: true,
    news: roundNews,
  },
};
