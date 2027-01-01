// Every text the page shows. They stand in a flat table (texts/en.ts). Here they get the shape the page reads: plain
// texts, and functions for texts with something filled in.

import type { Review } from "./api-types";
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

export const T = {
  phone: s("phone"),
  phoneKey: s("phone.key"),
  nav: {
    basics: s("nav.basics"),
    learn: s("nav.learn"),
    practice: s("nav.practice"),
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
  /** what each mode is, in a few words */
  what: {
    basics: s("checkin.toBasics"),
    learn: s("checkin.toLearn"),
    practice: s("checkin.toPractice"),
  },
  live: {
    wpm: s("live.wpm"),
    /** after the number of words of a round, 30 */ words: s("live.words"),
    check: s("live.check"),
    memory: s("live.memory"),
  },
  level: {
    at: (n: number) => s("level.at", { n }),
    /** what a level is */
    words: (n: number) => s("level.words", { n: written(n) }),
    done: (n: number) => s("level.done", { n }),
    /** what a level has over the one before it; a few of the words follow */
  },
  keyboard: {
    show: s("keyboard.show"),
    hints: s("keyboard.hints"),
    hide: s("keyboard.hide"),
  },
  /** name: what a screen reader calls a part of the page that has no words of its own */
  name: {
    text: s("name.text"),
    line: s("name.line"),
    space: s("name.space"),
  },
  letter: {
    newTitle: s("letter.newTitle"),
    openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
  },
  /** the letter a round of Learn is about */
  aim: {
    guided: s("aim.guided"),
    check: (l: string) => s("aim.check", { L: up(l) }),
    /** a check not passed: what it takes */
    retry: (n: number, all: number) => s("aim.retry", { n, all }),
    repeat: (l: string) => s("aim.repeat", { L: up(l) }),
    done: (l: string) => s("aim.done", { L: up(l) }),
    /** the next round is about its second half, or its first one */
    memory: (l: string) => s("aim.memory", { L: up(l) }),
    by: (l: string, finger: string) =>
      s(finger.endsWith("p") ? "aim.byPinky" : "aim.by", { L: up(l), finger: fingers[finger] ?? "" }),
  },
  checkin: {
    course: s("checkin.course"),
    title: s("checkin.title"),
    no: s("checkin.no"),
    little: s("checkin.little"),
    yes: s("checkin.yes"),
  },
  finish: {
    title: (n: number) => s("finish.title", { n }),
    start: s("finish.start"),
    stay: s("finish.stay"),
  },
  result: {
    first: (n: number, all: number) => s("result.first", { n, all }),
    /** why a letter or a pair came back, and how it went this time */
    again: ({ target, misses, seen }: Review, clean: number, count: number) =>
      s(misses ? "result.missed" : "result.slow", { L: up(target), n: misses, all: seen, clean, count }),
    /** the slow moves that the round had more of */
    pairs: (pairs: string[]) => s("result.pairs", { pairs: pairs.map(up).join(` ${s("result.and")} `) }),
    done: s("result.done"),
    clean: s("result.clean"),
    next: s("result.next"),
    /** what the next round is about, where it is something new */
    nextIs: (what: string) => s("result.nextIs", { what }),
    accuracy: s("result.accuracy"),
    speed: s("result.speed"),
  },
  data: {
    resetButton: s("data.resetButton"),
    forGood: s("data.forGood"),
    reset: { learn: s("data.reset.learn"), practice: s("data.reset.practice"), all: s("data.reset.all") },
    erases: { learn: s("data.erases.learn"), practice: s("data.erases.practice"), all: s("data.erases.all") },
    erased: { learn: s("data.erased.learn"), practice: s("data.erased.practice"), all: s("data.erased.all") },
    cancel: s("data.cancel"),
  },
  basics: {
    thumb: s("basics.thumb"),
    round: (n: number, total: number) => s("basics.round", { n, total }),
    name: {
      hands: s("basics.name.hands"),
      ladder: s("basics.name.ladder"),
    },
    how: {
      hands: s("basics.how.hands"),
      ladder: s("basics.how.ladder"),
    },
    passed: s("basics.passed"),
    end: {
      title: s("basics.end.title"),
      go: s("basics.end.go"),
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
  fingers,
};
