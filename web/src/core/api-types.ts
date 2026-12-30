// Written by go run ./tools/apitypes from the Go types: do not edit.

export interface Check {
  ready: boolean;
  words: number;
  wpm: number;
  lives: number;
}

export interface Checkin {
  unlocked: number;
}

export interface Confusion {
  want: string;
  typed: string;
  n: number;
}

export interface Difficulty {
  name: string;
  mistakes: number;
}

export interface File {
  progress: Progress;
  rounds: Round[];
}

export interface History {
  last?: LastRound | null;
  rounds: Round[];
  count: number;
  best: number;
  today: number;
  since: number;
}

export interface Imported {
  rounds: number;
}

export interface Key {
  char: string;
  finger: string;
  home?: boolean;
}

export interface KeyStat {
  count: number;
  errEma: number;
  timeEma: number;
  timedCount: number;
  startEma?: number;
  startCount?: number;
  held?: boolean;
  hits?: string;
  from?: number;
  slipped?: boolean;
  before?: number;
}

export interface LastRound {
  id?: string;
  mode: string;
  kind?: string;
  difficulty?: string;
  struck?: boolean;
  level?: number;
  lap?: number;
  length: string;
  wpm: number;
  accuracy: number;
  chars: number;
  consistency?: number | null;
  unlocked?: number;
  finishedAt: string;
  keys?: Sample[];
  words: Word[];
}

export interface Layout {
  fingers: Record<string, LayoutFinger>;
  rows: Key[][];
  offsets: number[];
}

export interface LayoutFinger {
  name: string;
  color: string;
  light: string;
}

export interface LearnResult {
  unlocked: number;
  newLetter: string;
  finished: boolean;
  skilled: boolean;
}

export interface LearnStats {
  letters: Letter[];
  unlocked: number;
  start: number;
  focus: string;
  gain: number;
  loss: number;
  tempo: Record<string, Tempo>;
  slip: number;
  check: Check;
  history: History;
  confusions: Confusion[];
  tired: boolean;
  days: number;
  finished: number;
  restarts: number;
}

export interface Letter {
  char: string;
  count: number;
  level: number;
  avgMs: number;
  open: boolean;
  done: boolean;
}

export interface Move {
  pair: string;
  was: number;
  now: number;
  misses?: boolean;
}

export interface Pair {
  pair: string;
  cost: number;
  misses?: boolean;
}

export interface PortionRequest {
  start: boolean;
  recent: string[];
  retry: string[];
  kind: string;
  level: number;
  focus: string;
}

export interface Portions {
  words: string[][];
  focus: string;
  pairs: Pair[];
}

export interface PracticeResult {
  newGoal: number;
  toLearn: boolean;
  consistency: number | null;
  pairs: Move[];
}

export interface PracticeStats {
  letters: Letter[];
  goal: number;
  calibrate: number;
  step: number;
  goals: number[];
  wordLevels: number[];
  absent: string[];
  standing: Standing;
  newWords: string[];
  owned: number[];
  difficulties: Difficulty[];
  sprints: number[];
  history: History;
  tired: boolean;
}

export interface Progress {
  letters: Record<string, KeyStat>;
  unlocked: number;
  lap: number;
  finished: number;
  restarts: number;
}

export interface Result {
  id: string;
  keys: Sample[];
  wpm: number;
  accuracy: number;
  perSecond: number[];
  length: string;
  kind: string;
  difficulty: string;
  struck: boolean;
  level: number;
}

export interface Round {
  id?: string;
  mode: string;
  kind?: string;
  difficulty?: string;
  struck?: boolean;
  level?: number;
  lap?: number;
  length: string;
  wpm: number;
  accuracy: number;
  chars: number;
  consistency?: number | null;
  unlocked?: number;
  finishedAt: string;
  keys?: Sample[];
}

export interface Sample {
  char: string;
  errors: number;
  ms: number;
  typed?: string;
  skipped?: string;
}

export interface Standing {
  level: number;
  passes: number;
  fails: number;
  moved: number;
  passAccuracy: number;
  passesUp: number;
}

export interface Step {
  step: number;
  goal: number;
}

export interface Tempo {
  inside: number;
  start: number;
}

export interface Word {
  word: string;
  wpm: number;
  accuracy: number;
}
