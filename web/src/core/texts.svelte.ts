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
/** sentence starts a text with a capital. */
const sentence = (s: string) => up(s.slice(0, 1)) + s.slice(1);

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
      free: s("nav.free"),
      /** in a narrow window */
      freeShort: s("nav.freeShort"),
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
      back: s("page.back"),
    },
    /** what each mode is, in a few words */
    what: {
      basics: s("checkin.toBasics"),
      learn: s("checkin.toLearn"),
      practice: s("checkin.toPractice"),
      free: s("free.what"),
    },
    check: { lost: (why: string) => s("check.lost", { why }), slow: s("check.slow") },
    chase: { name: s("chase.name"), held: (n: number) => s("chase.held", { n }) },
    live: {
      wpm: s("live.wpm"),
      seconds: s("live.seconds"),
    },
    settings: {
      words: s("settings.words"),
      goal: s("settings.goal"),
      round: s("settings.round"),
    },
    round: {
      unit: (n: number) => s("round.unit", {}, n),
      seconds: (n: number) => s("round.seconds", {}, n),
    },
    /** a number of words, short as it is in the row over the text; a sentence has it written out */
    words: (n: number) => (n >= 1000 ? `${written(n / 1000)}k` : `${n}`),
    level: {
      /** stands before the number: top 200 */
      top: s("level.top"),
      name: (n: string) => s("level.name", { n }),
    },
    keyboard: {
      show: s("keyboard.show"),
      hide: s("keyboard.hide"),
    },
    hands: {
      show: s("hands.show"),
      hide: s("hands.hide"),
    },
    /** name: what a screen reader calls a part of the page that has no words of its own */
    name: {
      text: s("name.text"),
      /** the way from the text to the buttons, which Tab does not take: it starts a new round */
      controls: s("name.controls"),
      line: s("name.line"),
      space: s("name.space"),
    },
    letter: {
      newTitle: s("letter.newTitle"),
      start: s("letter.start"),
      by: (finger: string) => sentence(s("letter.by", { finger: fingers[finger] ?? "" })),
      openOf: (n: number, all: number) => s("letter.openOf", { n, all }),
      missed: (n: number) => s("letter.missed", { n }, n),
    },
    /** the letter a round of Learn is about */
    aim: {
      /** stands before the letter: why the text has so much of it, by the server's name for that (engine.Why) */
      why: { new: s("aim.new"), misses: s("aim.misses"), slow: s("aim.slow") } as Record<string, string>,
      /** the same, where it lost nothing lately */
      keep: s("aim.keep"),
      /** the same, where the round is a check that opens the letter */
      check: s("aim.check"),
      /** the last round filled its key */
      done: (l: string) => s("aim.done", { L: up(l) }),
    },
    checkin: {
      title: s("checkin.title"),
      no: s("checkin.no"),
      little: s("checkin.little"),
      yes: s("checkin.yes"),
    },
    finish: {
      title: (n: number) => s("finish.title", { n }),
      /** each count in its own form for the number */
      took: (days: number, rounds: number, wpm: number) =>
        `${s("finish.took", { days }, days)} · ${rounds} ${s("finish.rounds", {}, rounds)} · ${wpm} ${s("live.wpm")}`,
      start: s("finish.start"),
      stay: s("finish.stay"),
    },
    skilled: {
      title: s("skilled.title"),
      why: (wpm: number, p: number) => s("skilled.why", { wpm, p }),
    },
    newWords: { title: (n: number) => s("newWords.title", { n: written(n) }), some: s("newWords.some") },
    toLearn: {
      title: s("toLearn.title"),
      why: (wpm: number, p: number) => s("toLearn.why", { wpm, p }),
      go: s("toLearn.go"),
    },
    result: {
      again: s("result.again"),
      accuracy: s("result.accuracy"),
      speed: s("result.speed"),
      best: s("result.best"),
      goalUp: (from: number, to: number) => s("result.goalUp", { from, to }),
      goalSet: (n: number) => s("result.goalSet", { n }),
      levelDown: (n: number) => s("result.levelDown", { n: written(n) }),
    },
    data: {
      progress: s("data.progress"),
      save: s("data.save"),
      load: s("data.load"),
      export: s("data.export"),
      import: s("data.import"),
      resetButton: s("data.resetButton"),
      restartLearn: s("data.restartLearn"),
      reset: s("data.reset"),
      confirmLearn: s("data.confirmLearn"),
      confirmReset: s("data.confirmReset"),
      learnErased: s("data.learnErased"),
      allErased: s("data.allErased"),
      confirmImport: (n: number) => s("data.confirmImport", { n }, n),
      replace: s("data.replace"),
      cancel: s("data.cancel"),
      imported: (n: number) => s("data.imported", { n }, n),
      importFail: s("data.importFail"),
    },
    basics: {
      name: {
        hands: s("basics.name.hands"),
        wave: s("basics.name.wave"),
        ladder: s("basics.name.ladder"),
        words: s("basics.name.words"),
      },
      how: {
        hands: s("basics.how.hands"),
        wave: s("basics.how.wave"),
        ladder: s("basics.how.ladder"),
        words: s("basics.how.words"),
      },
      passed: s("basics.passed"),
      start: s("basics.start"),
      end: {
        title: s("basics.end.title"),
        next: s("basics.end.next"),
        again: s("basics.end.again"),
      },
    },
    games: {
      tab: s("games.tab"),
      title: s("games.title"),
      name: { echo: s("games.name.echo"), rain: s("games.name.rain"), blind: s("games.name.blind") },
      what: { echo: s("games.what.echo"), rain: s("games.what.rain"), blind: s("games.what.blind") },
      /** how to play it, in three steps */
      steps: {
        echo: [s("games.step.echo.1"), s("games.step.echo.2"), s("games.step.echo.3")],
        rain: [s("games.step.rain.1"), s("games.step.rain.2"), s("games.step.rain.3")],
        blind: [s("games.step.blind.1"), s("games.step.blind.2"), s("games.step.blind.3")],
      },
      /** what to do at this moment of a game */
      do: {
        watch: s("games.do.watch"),
        repeat: s("games.do.repeat"),
        right: s("games.do.right"),
        slip: s("games.do.slip"),
        last: s("games.do.last"),
        catch: s("games.do.catch"),
        find: s("games.do.find"),
        shown: s("games.do.shown"),
      },
      stages: [s("games.stage.1"), s("games.stage.2"), s("games.stage.3")],
      go: s("games.go"),
      left: (n: number) => s("games.left", { n }),
      paused: s("games.paused"),
      lives: (n: number) => s("games.lives", { n }, n),
      score: (n: number) => s("games.score", { n }),
      points: s("games.points"),
      best: (n: number) => s("games.best", { n }),
      result: {
        echo: (n: number) => s("games.result.echo", { n }, n),
        rain: (n: number) => s("games.result.rain", { n }, n),
        blind: (n: number) => s("games.result.blind", { n }, n),
      },
      newBest: s("games.newBest"),
      record: (n: number) => s("games.record", { n }),
      hard: (letters: string) => s("games.hard", { keys: [...up(letters)].join(", ") }),
      again: s("games.again"),
      back: s("games.back"),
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
