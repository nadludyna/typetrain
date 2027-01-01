// Every text the page shows. They stand in a flat table (texts/en.ts). Here they get the shape the page reads: plain
// texts, and functions for texts with something filled in.

import { en, type Key } from "./texts/en";

const up = (s: string) => s.toUpperCase();

/** s is a text with its gaps filled. */
const s = (key: Key, fill: Record<string, string | number> = {}) =>
  en[key].replace(/\{(\w+)\}/g, (gap, name: string) => String(fill[name] ?? gap));

const digits = new Intl.NumberFormat("en", { useGrouping: "min2" });
const written = (n: number) => digits.format(n);
// a finger's name by its code (lp … rp, th)
const fingers: Record<string, string> = {
  lp: s("fingers.lp"),
  lr: s("fingers.lr"),
  lm: s("fingers.lm"),
  li: s("fingers.li"),
  ri: s("fingers.ri"),
  rm: s("fingers.rm"),
  rr: s("fingers.rr"),
  rp: s("fingers.rp"),
  th: s("fingers.th"),
};

const dayMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long" });
const shortMonth = new Intl.DateTimeFormat("en-GB", { month: "short" });
/** dated is a day in words: 14 November. */
export const dated = (d: Date) => dayMonth.format(d);
/** monthOf is the short name of its month: Nov. */
export const monthOf = (d: Date) => shortMonth.format(d);

export const T = {
  phone: s("phone"),
  phoneKey: s("phone.key"),
  nav: {
    basics: s("nav.basics"),
    learn: s("nav.learn"),
    practice: s("nav.practice"),
    progress: s("nav.progress"),
    back: s("nav.back"),
    toLight: s("nav.toLight"),
    toDark: s("nav.toDark"),
  },
  page: {
    keyboard: s("page.keyboard"),
    modes: s("page.modes"),
    steps: s("page.steps"),
    github: s("page.github"),
    loading: s("page.loading"),
  },
  progress: {
    none: s("progress.none"),
    start: s("progress.start"),
    days: (n: number) => s(n === 1 ? "progress.day" : "progress.days", { n: written(n) }),
    months: (n: number) => s("progress.months", { n: written(n) }),
    minutes: s("progress.minutes"),
    hours: s("progress.hours"),
    speed: s("progress.speed"),
    year: s("progress.year"),
  },
  live: {
    wpm: s("live.wpm"),
    /** after the number of words of a round, 30 */ words: s("live.words"),
  },
  level: {
    at: (n: number) => s("level.at", { n }),
    /** what a level is */
    words: (n: number) => s("level.words", { n: written(n) }),
    done: (n: number) => s("level.done", { n }),
    go: (n: number) => s("level.go", { n }),
  },
  /** name: what a screen reader calls a part of the page that has no words of its own */
  name: {
    text: s("name.text"),
    line: s("name.line"),
    space: s("name.space"),
  },
  letter: {
    /** the round of the letter: two with its key, then the check */
    round: (n: number) => s("letter.round", { n }),
    openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
  },
  /** the letter a round of Learn is about */
  aim: {
    repeat: s("aim.repeat"),
    done: (l: string) => s("aim.done", { L: up(l) }),
    /** a check not passed */
    missed: (right: number, all: number) => s("aim.missed", { right, all }),
    need: (need: number) => s("aim.need", { need }),
    next: (l: string) => s("aim.next", { L: up(l) }),
    by: (l: string, finger: string) =>
      s(finger.endsWith("p") ? "aim.byPinky" : "aim.by", { L: up(l), finger: fingers[finger] ?? "" }),
  },
  checkin: {
    title: s("checkin.title"),
    /** the button with the meaning of the words */
    ask: s("checkin.ask"),
    meaning: s("checkin.meaning"),
    no: s("checkin.no"),
    yes: s("checkin.yes"),
    /** where an answer leads */
    to: { no: s("checkin.toBasics"), yes: s("checkin.toPractice") },
  },
  /** what comes now, before a stage begins */
  intro: {
    go: s("intro.go"),
    basics: {
      title: s("intro.basics"),
      basics: s("intro.basics.basics"),
      learn: s("intro.basics.learn"),
      practice: s("intro.basics.practice"),
    },
    learn: {
      title: s("intro.learn"),
      label: { name: s("intro.label"), what: s("intro.label.what") },
      memory: { name: s("intro.memory"), what: s("intro.memory.what") },
      check: (need: number, all: number) => ({ name: s("intro.check"), what: s("intro.check.what", { need, all }) }),
    },
    practice: {
      title: s("intro.practice"),
      levels: (n: number, least: number, most: number) => ({
        name: s("intro.levels", { n }),
        what: s("intro.levels.what", { least: written(least), most: written(most) }),
      }),
      mistake: { name: s("intro.mistake"), what: s("intro.mistake.what") },
      picked: { name: s("intro.picked"), what: s("intro.picked.what") },
    },
  },
  finish: {
    title: (n: number) => s("finish.title", { n }),
    start: s("finish.start"),
  },
  result: {
    /** over the words that had one */
    mistakes: s("result.mistakes"),
    clean: s("result.clean"),
    next: s("result.next"),
    accuracy: s("result.accuracy"),
    speed: s("result.speed"),
  },
  data: {
    resetButton: s("data.resetButton"),
    forGood: s("data.forGood"),
    reset: { learn: s("data.reset.learn"), practice: s("data.reset.practice"), all: s("data.reset.all") },
    erased: { learn: s("data.erased.learn"), practice: s("data.erased.practice"), all: s("data.erased.all") },
    cancel: s("data.cancel"),
  },
  basics: {
    thumb: s("basics.thumb"),
    name: {
      hands: s("basics.name.hands"),
      ladder: s("basics.name.ladder"),
      keys: s("basics.name.keys"),
    },
    how: {
      hands: s("basics.how.hands"),
      ladder: s("basics.how.ladder"),
      keys: s("basics.how.keys"),
    },
    passed: s("basics.passed"),
    lap: (n: number) => s("basics.lap", { n }),
    end: {
      pace: (n: number) => s("basics.end.pace", { n }),
      /** under the pace that Learn needs */
      soon: (n: number) => s("basics.end.soon", { n }),
      ready: s("basics.end.ready"),
      laps: s("basics.end.laps"),
      go: s("basics.end.go"),
      again: s("basics.end.again"),
    },
  },
  warn: { caps: s("warn.caps") },
  pause: { words: s("pause.words") },
  save: {
    failed: s("save.failed"),
    refused: s("save.refused"),
    done: s("save.done"),
    saving: s("save.saving"),
    notKept: s("save.notKept"),
  },
  server: s("server"),
  session: { new: s("session.new") },
};
