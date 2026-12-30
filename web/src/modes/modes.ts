// The table of the modes with rounds. What the typing screen shows for a mode comes from its entry here, so it never asks
// which mode it is. A new mode is a new entry.

import type { Component } from "svelte";
import { LETTERS } from "../core/basics";
import { app, type Mode } from "../core/state.svelte";
import { T } from "../core/texts.svelte";
import { type Caps, fullCaps, learnCaps, practiceCaps } from "../typing/caps";
import FreeOptions from "./FreeOptions.svelte";
import { freeSource } from "./free";
import { checkNews, learnSource } from "./learn";
import Pace from "./Pace.svelte";
import Path from "./Path.svelte";
import { practiceSource, roundNews } from "./practice";
import RoundOptions from "./RoundOptions.svelte";
import type { LineProps, News, RoundResult } from "./result";
import type { Source } from "./source";
import Tempo from "./Tempo.svelte";

export interface ModeView {
  /** where the text of a round comes from */
  source: () => Source;
  /** the choices the source depends on: a changed one makes a new source and a new round */
  choices: () => unknown[];
  /** the row over the text: where the typist is. It stays while cards come and go */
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
    choices: () => [app.replaced.learn],
    top: Path,
    line: Tempo,
    caps: learnCaps,
    hands: true,
    news: checkNews,
  },
  practice: {
    source: practiceSource,
    choices: () => [app.kind, app.replaced.practice],
    top: RoundOptions,
    line: Pace,
    caps: practiceCaps,
    plain: true,
    news: roundNews,
  },
  free: {
    source: freeSource,
    choices: () => [app.level, app.length, app.replaced.free],
    top: FreeOptions,
    line: Pace,
    caps: () => fullCaps(LETTERS),
    plain: true,
    news: (landed) => (landed && app.free?.tired ? { text: T.tired } : null),
  },
};
