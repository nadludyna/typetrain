// Every text the page shows, in each language of the site. Each language is a
// flat table in texts/. Here the texts get the shape the page reads: plain
// texts, and functions for texts with something filled in or with forms for
// numbers (chosen by the language's own rules). T is reactive: a new language
// redraws only the words.

import { kept } from "./stored";
import { en, type Key, type Table } from "./texts/en";
import { pl } from "./texts/pl";
import { ru } from "./texts/ru";

export const LANGS = ["en", "pl", "ru"] as const;
export type Lang = (typeof LANGS)[number];

const tables: Record<Lang, Table> = { en, pl, ru };

const up = (s: string) => s.toUpperCase();

/** bound keeps a dash off the start of a line and, in Polish and Russian, a word of one or two letters off its end. */
const bound = (text: string, lang: Lang) =>
  text
    .split(" ")
    .reduce(
      (line, word) =>
        line + (word === "—" || (lang !== "en" && /(^|\s)\p{L}{1,2}$/u.test(line)) ? "\u00a0" : " ") + word,
    );

/** words reads a language's texts: s(key, fill, count) is the text with its gaps filled, in the form for count. */
function words(lang: Lang) {
  const rules = new Intl.PluralRules(lang);
  const order = lang === "en" ? ["one", "other"] : ["one", "few", "many"];
  return (key: Key, fill: Record<string, string | number> = {}, count?: number) => {
    const text = tables[lang][key];
    const forms = text.split(" | ");
    const form = count === undefined ? 0 : Math.max(0, order.indexOf(rules.select(count)));
    const filled = (forms[Math.min(form, forms.length - 1)] ?? text).replace(/\{(\w+)\}/g, (m, name: string) =>
      name in fill ? String(fill[name]) : m,
    );
    return bound(filled, lang);
  };
}

function build(lang: Lang) {
  const s = words(lang);
  const digits = new Intl.NumberFormat(lang, { useGrouping: "min2" });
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
  return {
    phone: s("phone"),
    phoneKey: s("phone.key"),
    nav: {
      basics: s("nav.basics"),
      learn: s("nav.learn"),
      practice: s("nav.practice"),
      toLight: s("nav.toLight"),
      toDark: s("nav.toDark"),
      language: s("nav.language"),
    },
    page: {
      keyboard: s("page.keyboard"),
      modes: s("page.modes"),
      steps: s("page.steps"),
      github: s("page.github"),
      loading: s("page.loading"),
    },
    round: (n: number, total: number) => s("round", { n, total }),
    /** what each mode is, in a few words */
    what: {
      basics: s("checkin.toBasics"),
      learn: s("checkin.toLearn"),
      practice: s("checkin.toPractice"),
    },
    live: {
      wpm: s("live.wpm"),
      /** after the number of words of a round, 30 */ words: s("live.words"),
    },
    level: {
      at: (n: number) => s("level.at", { n }),
      /** after how full it is, 25 % */ completed: s("level.completed"),
      /** what a level is */
      words: (n: number) => s("level.words", { n: written(n) }),
      done: (n: number) => s("level.done", { n }),
      opens: (n: number, words: number) => s("level.opens", { n, words: written(words) }),
      start: (n: number) => s("level.start", { n }),
      /** what a level has over the one before it; a few of the words follow */
    },
    keyboard: {
      show: s("keyboard.show"),
      hide: s("keyboard.hide"),
    },
    /** name: what a screen reader calls a part of the page that has no words of its own */
    name: {
      text: s("name.text"),
      line: s("name.line"),
      space: s("name.space"),
    },
    letter: {
      openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
    },
    /** the letter a round of Learn is about */
    aim: {
      letter: (l: string) => s("aim.letter", { L: up(l) }),
      learned: (n: number, all: number) => s("aim.learned", { n, all }),
      /** what a round is about: a new letter, the same one from memory, or one more round of one learned */
      new: (l: string, finger: string) =>
        s(finger.endsWith("p") ? "aim.newPinky" : "aim.new", { L: up(l), finger: fingers[finger] ?? "" }),
      again: (l: string) => s("aim.again", { L: up(l) }),
      done: (l: string) => s("aim.done", { L: up(l) }),
      memory: (l: string) => s("aim.memory", { L: up(l) }),
      next: (l: string) => s("aim.next", { L: up(l) }),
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
      pace: (n: number) => s("result.pace", { n }, n),
      /** how many of the round's words had no mistake, and all of them */
      right: (n: number, all: number) => s("result.right", { n, all }),
      clean: s("result.clean"),
      next: s("result.next"),
      /** the pairs of letters that the round of Reinforce brings more of: one or two */
      pairs: ([a = "", b]: string[]) =>
        s("result.pairs", { pairs: b ? s("result.both", { a: up(a), b: up(b) }) : up(a) }),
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
}

/** storedLang is the language chosen before, else the browser's own if the site has it. */
export function storedLang(): Lang {
  const l = kept<unknown>("lang", globalThis.navigator?.language?.slice(0, 2));
  return LANGS.includes(l as Lang) ? (l as Lang) : "en";
}

/** T is the texts of the language in use. */
export const T = $state(build(storedLang()));

export function useLang(lang: Lang) {
  Object.assign(T, build(lang));
}
