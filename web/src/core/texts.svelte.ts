// Every text the page shows, in each language of the site. The words live in
// one flat table per language (texts/); a language without a text falls back
// to English. Here they are put in the shape the page reads: plain texts, and
// functions for texts with something filled in or with forms for numbers
// (chosen by the language's own rules). T is reactive: a new language redraws
// only the words.

import { kept } from "./stored";
import { en, type Key, type Table } from "./texts/en";
import { pl } from "./texts/pl";
import { ru } from "./texts/ru";

export const LANGS = ["en", "pl", "ru"] as const;
export type Lang = (typeof LANGS)[number];

const tables: Record<Lang, Table> = { en, pl, ru };

const up = (s: string) => s.toUpperCase();
/** sentence starts a text with a capital. */
const sentence = (s: string) => up(s.slice(0, 1)) + s.slice(1);

/** words reads a language's texts: s(key, fill, count) is the text with its gaps filled, in the form for count. */
function words(lang: Lang) {
  const rules = new Intl.PluralRules(lang);
  const order = lang === "en" ? ["one", "other"] : ["one", "few", "many"];
  return (key: Key, fill: Record<string, string | number> = {}, count?: number) => {
    const text = tables[lang][key] ?? en[key];
    const forms = text.split(" | ");
    const form = count === undefined ? 0 : Math.max(0, order.indexOf(rules.select(count)));
    return (forms[Math.min(form, forms.length - 1)] ?? text).replace(/\{(\w+)\}/g, (m, name: string) =>
      name in fill ? String(fill[name]) : m,
    );
  };
}

function build(lang: Lang) {
  const s = words(lang);
  // a finger's name by its code (lp … rp, th), for the stats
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
      welcome: s("nav.welcome"),
      learn: s("nav.learn"),
      practice: s("nav.practice"),
      stats: s("nav.stats"),
      theme: s("nav.theme"),
      language: s("nav.language"),
    },
    footer: {
      rounds: (n: number) => s("footer.rounds", {}, n),
      keyboard: s("footer.keyboard"),
      modes: s("footer.modes"),
      steps: s("footer.steps"),
      github: s("footer.github"),
      reset: s("footer.reset"),
      loading: s("footer.loading"),
    },
    what: { basics: s("what.basics"), learn: s("what.learn"), practice: s("what.practice") },
    live: {
      wpm: s("live.wpm"),
      seconds: s("live.seconds"),
      ms: s("live.ms"),
    },
    round: {
      label: s("round.label"),
      words: (n: number) => s("round.words", { n }, n),
      tip: { words: s("round.tip.words"), sprint: s("round.tip.sprint") },
    },
    mistakes: {
      label: s("mistakes.label"),
      none: s("mistakes.none"),
      tip: { none: s("mistakes.tip.none"), limit: (n: number) => s("mistakes.tip.limit", { n }, n) },
    },
    words: (n: number) => (n >= 1000 ? `${n / 1000}k` : `${n}`),
    level: {
      label: s("level.label"),
      top: (n: string) => s("level.top", { n }),
      tip: (n: string) => s("level.tip", { n }),
    },
    goal: {
      label: s("goal.label"),
      speed: s("goal.speed"),
      wpm: (n: number) => s("goal.wpm", { n }),
      tip: s("goal.tip"),
      full: (n: number) => s("goal.full", { n }),
    },
    toNext: (left: number, w: string) => s("toNext", { left, words: w }, left),
    picker: { next: s("picker.next"), back: s("picker.back") },
    keyboard: {
      show: s("keyboard.show"),
      hide: s("keyboard.hide"),
      fingers: s("keyboard.fingers"),
    },
    /** name: what a screen reader calls a part of the page that has no words of its own */
    name: {
      text: s("name.text"),
      /** the way from the text to the buttons, which Tab does not take: it starts a new round */
      controls: s("name.controls"),
      line: s("name.line"),
      result: s("name.result"),
      space: s("name.space"),
    },
    letter: {
      newTitle: s("letter.newTitle"),
      by: (finger: string) => sentence(s("letter.by", { finger: fingers[finger] ?? "" })),
      start: s("letter.start"),
      openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
      reach: (dir: "up" | "down", home: string) => s("letter.reach", { dir: s(`letter.${dir}`), home: up(home) }),
      /** a locked letter's turn: 1 for the next one to open */
      opens: (turn: number) => (turn === 1 ? s("letter.next") : s("letter.later", { n: turn - 1 }, turn - 1)),
      accuracy: (p: number) => s("letter.accuracy", { p }),
      mastered: (p: number) => s("letter.mastered", { p }),
      pick: s("letter.pick"),
      unpick: s("letter.unpick"),
      pace: (l: string, ms: number, g: number) => s("letter.pace", { L: up(l), ms, g }),
      mastery: s("letter.mastery"),
      perPress: s("letter.perPress"),
      presses: (n: number) => s("letter.presses", {}, n),
      instead: (l: string) => s("letter.instead", { L: up(l) }),
      slowPairs: s("letter.slowPairs"),
      opensAt: (n: string, m: number) => s("letter.opensAt", { N: up(n), m }),
      workUntil: (m: number) => s("letter.workUntil", { m }),
      fullAt: (g: string) => s("letter.fullAt", { g }),
      click: s("letter.click"),
      clickUndo: s("letter.clickUndo"),
      noteTip: (l: string, level: string, m: number, n: string) => s("letter.noteTip", { L: l, level, m, N: n }),
      noteHold: (l: string, level: string, m: number) => s("letter.noteHold", { L: l, level, m }),
      noteNew: (l: string, m: number, n = "") =>
        n ? s("letter.noteNewTip", { L: l, m, N: n }) : s("letter.noteNew", { L: l, m }),
    },
    guide: {
      open: s("guide.open"),
      basics: s("guide.basics"),
      learn: s("guide.learn"),
      practice: s("guide.practice"),
      ring: (m: number) => s("guide.ring", { m }),
    },
    checkin: {
      title: s("checkin.title"),
      no: s("checkin.no"),
      little: s("checkin.little"),
      yes: s("checkin.yes"),
      to: { no: s("checkin.toBasics"), little: s("checkin.toLearn"), yes: s("checkin.toPractice") },
      calm: s("checkin.calm"),
    },
    finish: {
      title: (n: number) => s("finish.title", { n }),
      /** each count in its own form for the number; the days are left out when they are not known */
      took: (days: number | null, rounds: number, wpm: number) =>
        [
          days === null ? "" : s("finish.took", { days }, days),
          `${rounds} ${s("footer.rounds", {}, rounds)}`,
          `${wpm} ${s("live.wpm")}`,
        ]
          .filter(Boolean)
          .join(" · "),
      start: s("finish.start"),
      stay: s("finish.stay"),
    },
    skilled: {
      title: s("skilled.title"),
      why: (wpm: number, p: number) => s("skilled.why", { wpm, p }),
    },
    toLearn: {
      title: s("toLearn.title"),
      why: (wpm: number, p: number) => s("toLearn.why", { wpm, p }),
      go: s("toLearn.go"),
    },
    result: {
      details: s("result.details"),
      next: s("result.next"),
      again: s("result.again"),
      accuracy: s("result.accuracy"),
      speed: s("result.speed"),
      steadiness: s("result.steadiness"),
      now: s("result.now"),
      more: s("result.more"),
      best: (n: number) => s("result.best", { n }),
      byWord: s("result.byWord"),
      goalReached: (n: number) => s("result.goalReached", { n }),
      goalUp: (from: number, to: number) => s("result.goalUp", { from, to }),
      levelUp: (n: string) => s("result.levelUp", { n }),
      levelDown: (n: string) => s("result.levelDown", { n }),
      struck: s("result.struck"),
      passed: s("result.passed"),
      measuring: (n: number, of: number) => s("result.measuring", { n, of }),
    },
    stats: {
      none: s("stats.none"),
      finished: (n: number) => s("stats.finished", { n }, n),
      restarts: (n: number) => s("stats.restarts", { n }, n),
      allOpen: s("stats.allOpen"),
      toPractice: s("stats.toPractice"),
      topLevel: s("stats.topLevel"),
      lately: (d: string) => s("stats.lately", { d }),
      steady: s("stats.steady"),
      record: s("stats.record"),
      byRound: s("stats.byRound"),
      today: s("stats.today"),
      owned: s("stats.owned"),
      back: s("stats.back"),
    },
    settings: {
      progress: s("settings.progress"),
      export: s("settings.export"),
      import: s("settings.import"),
      restartLearn: s("settings.restartLearn"),
      reset: s("settings.reset"),
      confirmLearn: s("settings.confirmLearn"),
      confirmReset: s("settings.confirmReset"),
      confirmImport: (n: number) => s("settings.confirmImport", { n }, n),
      cancel: s("settings.cancel"),
      imported: (n: number) => s("settings.imported", { n }, n),
      importFail: s("settings.importFail"),
    },
    welcome: {
      step: [0, 1, 2, 3, 4].map((i) => s(`welcome.step.${i}` as Key)),
      doneTitle: s("welcome.doneTitle"),
      doneText: (n: number) => s("welcome.doneText", { n }, n),
      skip: s("welcome.skip"),
      lines: (n: number, of: number) => s("welcome.lines", { n, of }),
      start: s("welcome.start"),
    },
    warn: { caps: s("warn.caps") },
    pause: { words: s("pause.words"), away: s("pause.away") },
    tired: s("tired"),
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
