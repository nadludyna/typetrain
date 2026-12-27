<script module lang="ts">
  /** the message that the server is away is about a text that did not come, here or in the mode open before; not about
   * stats or a setting, of which the next words say nothing */
  let unanswered = false;
</script>

<script lang="ts">
  // The typing screen every mode shares: the text, the caret, the round's
  // progress and what the keys of the board show. Its words come from a
  // Source (modes/); the rules of a press are in core/round.ts.
  import { type Snippet, tick, untrack } from "svelte";
  import { fingerColor, letterOf } from "../core/keys";
  import { breakLines, columns } from "../core/lines";
  import { EASE, reduced } from "../core/motion";
  import { type Pause, pauseAfter, QUIET_AFTER_MS } from "../core/pause";
  import { canRetry, RETRY_MS } from "../core/api";
  import { type Draw, Mark, Round } from "../core/round";
  import { app } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { stash, unstash } from "../modes/kept";
  import { land } from "../modes/landed.svelte";
  import { MEASURE } from "../modes/look";
  import type { Settings } from "../modes/modes";
  import { type MeasureKind, msPerKey, type RoundResult, VALUE } from "../modes/result";
  import type { Card, Source } from "../modes/source";
  import { dismiss, toast } from "../ui/messages.svelte";
  import { tip } from "../ui/tip";
  import { board, type Corner, keysHidden, Layer, type Space, VIEW_MS } from "./boardState.svelte";
  import Caret from "./Caret.svelte";
  import type { Caps } from "./caps";
  import CornerKey from "./CornerKey.svelte";
  import SettingsKey from "./SettingsKey.svelte";

  let {
    source,
    numbers,
    caps,
    after,
    guide = false,
    settings,
    note,
    brief,
    label,
  }: {
    source: Source;
    /** the numbers of a round, the main one first; two of them stand over the next one's text */
    numbers: MeasureKind[];
    /** what the keys show; `landed` is the round just finished, `explained` shows every key's exact value, `started`: a
     * round is being typed */
    caps: (landed: RoundResult | null, explained: boolean, started: boolean) => Caps;
    /** shows a card and resolves when it is closed */
    after: (c: Card) => Promise<void>;
    /** lights the key to press, and gives the letter to type its finger's colour */
    guide?: boolean;
    settings?: Settings;
    /** what the space bar says before the first key of a round */
    note?: () => Space | null;
    /** the state of the mode in a few words, shown where the board is hidden or too small to read */
    brief?: Snippet;
    /** what the board's label says: what the lines on the keys are, or a question about the keyboard */
    label?: Snippet;
  } = $props();

  const SAVING_MS = 400; // a save, or the next words, that take longer say so: on a fast connection nothing flickers
  const HABIT_MS = 700; // a key this soon after another one goes on typing: a space opens no settings, a letter no round
  const MEANT = 3; // so many letters of the next text, typed without that pause, are no habit: they begin it
  const WORDS_MS = 150; // new words at the end of the text fade in

  let chars = $state<string[]>([]);
  let marks = $state<Mark[]>([]);
  let slips = $state<string[]>([]);
  let extras = $state<Record<number, string[]>>({});

  let pos = $state(0);
  let typed = $state(0);
  let started = $state(false);
  let setting = $state(false); // the settings of the round are on the keys
  let pressed = Number.NEGATIVE_INFINITY; // when a letter or a space was last pressed, or Tab, or Backspace soon after
  let pause = $state<Pause>("");
  let back = $state(false); // the pause is a look at another screen, so nobody is asked whether they are still there
  let woke = 0; // when a key that typed nothing last ended a pause
  // the round just finished, until the next one is begun: its numbers stand in the head row above that one's text
  let shown = $state.raw<RoundResult | null>(null);
  let holds = false; // letters still typed on from that round begin no other one
  let held: { ch: string; at: number }[] = []; // the last MEANT of them
  let told = $state(false); // the settings were opened since: the space bar says them, no longer what that round changed
  let skipped = false; // Tab was pressed while a round was on its way to the server: the next one begins at once
  let busy = $state(false);
  let ended = $state(false); // this text's round is over: a text it left in the middle has no key to press
  let saving = $state(false); // a round's end on its way to the server, for longer than SAVING_MS
  let late = $state(false); // the text is typed to its end, or there is none, and the next words are still on their way
  let gone = $state(0); // a time round's whole seconds gone
  let queue: Promise<void> = Promise.resolve();
  let asked: number[] = []; // the round's portions asked for and not in yet, oldest first
  let missed = -1; // a portion that did not come: asked again when the next one is done, instead of it
  let generation = 0;

  let box = $state<HTMLDivElement>();
  let slide = $state<HTMLDivElement>();
  let cell = $state<HTMLElement>(); // one character of the text, to measure
  let spans: HTMLSpanElement[] = $state([]);
  let texts = $state(0); // the texts shown so far: a new one is a new element, so nothing glides over from the old one

  // The text is set in lines of `cols` characters (core/lines.ts). --lines of them are shown (app.css): three, fewer in
  // a short window. With three, the line being typed is the middle one from the second line on; with fewer, the first
  let cols = $state(0);
  let shownLines = $state(3);
  let starts = $state.raw<number[]>([]); // the index each line begins at
  const firsts = $derived(new Set(starts.slice(1)));
  const row = $derived(Math.max(0, starts.findLastIndex((s) => s <= pos)));
  let whole = $state(false); // the round's last word is on the screen: no line comes after the last one
  const scroll = $derived.by(() => {
    const to = row - (shownLines >= 3 ? 1 : 0);
    return Math.max(0, whole ? Math.min(to, starts.length - shownLines) : to);
  });

  const length = $derived(source.length());
  // a time round's seconds left, from the present length: a sprint's comes with the stats, which may be later than its text
  const left = $derived(length.kind === "time" ? Math.max(0, length.n - gone) : 0);
  const next = $derived(chars[pos] ?? "");

  // what the round marks is drawn here
  const draw: Draw = {
    mark: (i, m, slip) => {
      marks[i] = m;
      slips[i] = slip;
    },
    extras: (at, letters) => {
      extras[at] = letters;
    },
  };
  // the round being typed. One without words takes no keys: it is here before the first text and after a round's end
  let round = new Round(draw);

  function add(portions: string[][]) {
    const before = chars.length;
    round.append(portions);
    // the server sends whole portions: what is after the round's last letter is not shown
    const end = round.endAt < 0 ? round.text.length : round.endAt;
    chars.push(...round.text.slice(before, end));
    marks.push(...round.marks.slice(before, end));
    slips.push(...round.slips.slice(before, end));
    setLines(before);
    whole = round.endAt >= 0;
    late = false;
  }

  /** setLines breaks the text into lines from its last line on; the letters before `kept` stay on theirs. */
  function setLines(kept: number) {
    if (!cols) measure();
    const from = starts.at(-1) ?? 0;
    starts = [...starts.slice(0, -1), ...breakLines(chars.join(""), cols, { from, kept, end: round.endAt >= 0 })];
  }

  /** measure reads how many characters and lines the window has room for. On a change the text is set anew, at once: a
   * glide from the old place would show the caret outside the lines or away from its letter. */
  function measure() {
    if (!box?.clientWidth || !cell) return; // the screen is hidden
    const style = getComputedStyle(box);
    const room = Number(style.getPropertyValue("--lines"));
    const width = box.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    const fit = columns(width, Number.parseFloat(getComputedStyle(cell).width));
    if (fit === cols && room === shownLines) return;
    shownLines = room;
    if (fit !== cols) {
      cols = fit;
      starts = [];
      if (chars.length) setLines(0);
    }
    void tick().then(() => {
      for (const glide of slide?.getAnimations({ subtree: true }) ?? []) glide.finish();
    });
  }
  $effect(() => {
    if (!box) return;
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    return () => watch.disconnect();
  });

  /** load puts a new round on the screen once its text is there. Until then the round in progress stays as it is: if no
   * text comes, it can still be typed. */
  async function load() {
    const id = ++generation;
    clearTimeout(waiting);
    begun = performance.now();
    busy = true;
    const { mode } = source;
    const l = source.length();
    try {
      const { words, focus, pairs } = await source.start();
      answered();
      if (id !== generation) return;
      app.leans[mode] = { focus, pairs };
      round = new Round(draw, l.kind === "words" ? l.n : 0);
      clear();
      texts++;
      add(words);
    } catch {
      noText();
      if (id === generation) {
        // the text shown is of a round that has ended: it goes, and the page says that the next one comes by itself
        if (!round.text) {
          clear();
          late = true;
        }
        waiting = setTimeout(load, RETRY_MS);
      }
    } finally {
      if (id === generation) busy = false;
      app.firstText = true;
    }
  }

  function noText() {
    unanswered = true;
    toast(T.server);
  }

  /** answered: words have come, so the message that they do not is no longer true. */
  function answered() {
    if (unanswered) dismiss(T.server);
    unanswered = false;
  }

  /** clear empties the screen of the last round's text and state. */
  function clear() {
    chars = [];
    marks = [];
    slips = [];
    extras = {};
    starts = [];
    pos = typed = gone = 0;
    app.liveLetters = {};
    started = ended = saving = whole = false;
    pause = "";
    app.focus = false;
    queue = Promise.resolve();
    asked = [];
    missed = -1;
  }

  // Tab pressed again and again gives a new text twice a second at most, so the text does not flicker. A letter typed
  // before the next text comes keeps the round it was typed in, and a new text from a setting is the one asked for
  let begun = 0;
  let waiting: ReturnType<typeof setTimeout> | undefined;
  function another() {
    clearTimeout(waiting);
    waiting = setTimeout(load, Math.max(0, begun + VIEW_MS - performance.now()));
  }

  /** begin is the Tab key: in a round it starts another one; after a round the next one is loaded already, or on its way,
   * and it begins. */
  function begin() {
    const after = busy || shown;
    skipped = busy;
    holds = false;
    shown = null;
    if (!after) another();
  }

  /** fadeIn fades in the letters from this one on: words that came while typing. Only those in sight: the text goes on
   * below the lines shown. */
  async function fadeIn(from: number) {
    if (reduced()) return;
    await tick();
    const below = starts[scroll + shownLines] ?? chars.length;
    for (let i = from; i < below; i++)
      spans[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WORDS_MS, easing: EASE });
  }

  function press(ch: string, now: number) {
    if (busy || round.done) return;
    clearTimeout(waiting);
    if (length.kind === "time" && round.elapsed(now) >= length.n * 1000) {
      finish();
      return;
    }
    const at = pos;
    const want = chars[at] ?? "";
    const out = round.type(ch, now);
    if (!out.taken) {
      // a key that types nothing still says the typist is here: the pause's notice goes, and the still time
      // counts from it
      if (pause) {
        pause = "";
        woke = now;
      }
      return;
    }
    shown = null; // only a key that begins the next round puts the last one's numbers away
    started = round.startTime !== null;
    pause = "";
    if (!app.focus) {
      app.focus = true;
      box?.scrollIntoView({ block: "nearest" }); // zoomed in far, the text may be below the window's edge
    }
    pos = round.pos;
    typed = round.wordsTyped;
    if (want !== " " && want !== "") {
      const ok = marks[at] === Mark.Right;
      const [right = 0, all = 0] = app.liveLetters[want] ?? [];
      app.liveLetters[want] = [right + (ok ? 1 : 0), all + 1]; // only what reads this letter redraws
    }
    if (out.portionDone >= 0) more(missed >= 0 ? missed : out.portionDone);
    // the text ran out before the round's end and no words are on their way: none will come (the server is
    // gone), so the round ends with what is typed and is saved, or waits in the browser, instead of being stuck
    const stuck = round.done && !asked.length;
    if (out.roundDone || stuck || source.struck?.(round)) finish();
  }

  function more(k: number) {
    const mine = round;
    const waits = asked;
    waits.push(k);
    queue = queue.then(async () => {
      try {
        if (mine !== round) return;
        const words = await source.next(k, mine);
        if (words.length) answered(); // with none the round has all its words, and the server was not asked
        if (mine !== round) return;
        missed = -1;
        if (words.length) {
          const from = chars.length;
          add(words);
          void fadeIn(from);
        }
      } catch {
        noText();
        if (mine === round) missed = k;
      } finally {
        waits.shift();
        // the typist got to the text's end while these words were on their way, and they did not come
        if (mine === round && !waits.length && round.done && !busy) finish();
      }
    });
  }

  async function finish() {
    if (busy) return;
    app.focus = false;
    busy = ended = true;
    late = skipped = false;
    app.leans[source.mode].pairs = []; // the next round names its own
    const id = generation;
    const mine = round;
    showClock(performance.now());
    if (length.kind === "time" && left === 0) mine.timeUp(length.n);
    // the save may take so long that another round is begun meanwhile (a letter picked, the data erased): then nothing of
    // this one is shown over it. A round that itself moved the word level has no text after it yet, and shows its numbers
    const passed = () => round !== mine && round.text !== "";
    const slow = setTimeout(() => (saving = !passed()), SAVING_MS);
    try {
      // words still on their way are not waited for: they are of no use to this round, and a mode opened meanwhile would
      // leave it unsaved
      const a = await source.finish(mine, () => id === generation).finally(() => {
        clearTimeout(slow);
        if (!passed()) saving = false;
      });
      if (passed()) return;
      // the saved levels hold the round's presses now: counted on again, a card that holds the next round back would
      // show every letter the round typed higher than it is. In a text begun since they are another round's
      if (id === generation) app.liveLetters = {};
      if (!skipped) {
        shown = a.result;
        holds = !!source.holds;
        held = [];
        told = false;
      }
      // what the round opened (a new letter, the finish) is an event: it is shown at once, not behind a key
      if (a.next) await after(a.next);
    } catch (err) {
      // a round the server turned down is gone; one it could not take now waits in the browser (core/api.ts save)
      toast(canRetry(err) ? T.save.failed : T.save.refused);
    }
    if (id !== generation) return;
    busy = false;
    round = new Round(draw);
    await load();
  }

  /** setUp opens the settings of the round, before its first key. */
  function setUp() {
    if (started || busy) return;
    holds = false;
    told = true;
    setting = true;
  }

  const close = () => {
    setting = false;
  };

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.code === "Backquote") return; // the stats' key: with Caps Lock on it must not bring the message about it
    // whoever types slowly has longer gaps: twice the usual one of the round just finished is still no pause
    const gap = Math.max(HABIT_MS, shown ? 2 * msPerKey(shown.round.wpm) : 0);
    const typesOn = e.timeStamp - pressed <= Math.min(gap, QUIET_AFTER_MS);
    if (e.key === "Tab") {
      pressed = e.timeStamp;
      e.preventDefault();
      begin();
      return;
    }
    if (e.metaKey || ((e.altKey || e.ctrlKey) && e.key !== "Backspace")) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      // a hand correcting the last round's end is still typing on; after a pause this key begins nothing
      if (typesOn) pressed = e.timeStamp;
      held.pop();
      if (busy) return;
      // with Ctrl, or Option on a Mac, the whole word back
      round.backspace(e.ctrlKey || e.altKey, e.timeStamp || performance.now());
      pause = "";
      pos = round.pos;
      typed = round.wordsTyped;
      return;
    }
    if (e.key === " ") e.preventDefault();
    if (e.key.length !== 1) return;
    pressed = e.timeStamp;
    if (e.repeat) return;
    const waits = holds && typesOn;
    if (e.key === " " && settings && !started && !waits) {
      if (!typesOn) setUp();
      return;
    }
    if (e.getModifierState?.("CapsLock")) {
      toast(T.warn.caps);
      return;
    }
    dismiss(T.warn.caps);
    const ch = letterOf(e);
    if (ch !== " " && !/^[a-z]$/.test(ch)) return;
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    const at = e.timeStamp || performance.now();
    if (!waits) {
      holds = false;
      press(ch, at);
      return;
    }
    if (busy) return; // the last text is still on the page
    held = [...held, { ch, at }].slice(-MEANT);
    if (held.length < MEANT || held.some((k, i) => k.ch !== chars[i])) return;
    holds = false;
    for (const k of held) press(k.ch, k.at);
  }

  /** showClock sets a time round's countdown to the time at. */
  function showClock(at: number) {
    if (round.startTime === null) return;
    gone = Math.floor(round.elapsed(at) / 1000);
  }

  // The clock: a time round ends when its time is up. A still moment stops the clock of a words round at its last key
  // (core/pause.ts). That is not announced: whoever types slower than that would be told after every letter. Only a
  // typist who is away is.
  $effect(() => {
    const timer = setInterval(() => {
      if (round.startTime === null || round.lastKey === null || busy) return;
      const now = performance.now();
      late = round.done && now - round.lastKey >= SAVING_MS;
      // a sprint's clock runs through a still moment: it is a race against the time; leaving the page still stops it
      const p = pause === "away" ? pause : length.kind === "time" ? "" : pauseAfter(now - Math.max(round.lastKey, woke));
      if (p) {
        if (!round.paused) {
          round.pause(round.lastKey);
          showClock(round.lastKey);
        }
        // at the end of the text no key goes on until the next words come
        if (p !== pause && !round.done) {
          pause = p;
          back = false;
        }
        if (p === "away") app.focus = false;
        return;
      }
      showClock(now);
      if (length.kind === "time" && left === 0) finish();
    }, 250);
    window.addEventListener("blur", away);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", away);
    };
  });

  /** away stops the round, a sprint too: the typist has left for another window, or for a screen opened over the text. */
  function away() {
    if (round.startTime === null || busy) return;
    round.pause(performance.now());
    pause = "away";
    app.focus = false;
  }
  $effect(() => {
    if (!app.over) return;
    setting = false;
    untrack(away);
    back = true;
  });

  // A new source (another mode, or what its rounds are made of has changed: the choices of modes/modes.ts) starts a new
  // round, without the last one's numbers. The round that a mode kept while another was open comes back, paused.
  $effect(() => {
    source;
    untrack(() => {
      shown = null;
      holds = late = false;
      round = new Round(draw); // the round of the old source is let go
      if (!restore()) load();
    });
  });

  function restore(): boolean {
    const k = unstash(source);
    if (!k) return false;
    generation++;
    round = k.round;
    round.draw = draw;
    ({ extras, cols, starts, missed } = k);
    add([]); // the letters and the marks the round holds
    pos = round.pos;
    typed = round.wordsTyped;
    app.liveLetters = k.letters;
    started = true;
    pause = "away"; // the next letter or space goes on
    back = true;
    if (round.lastKey !== null) showClock(round.lastKey);
    if (missed >= 0) more(missed); // words that were on their way when the screen closed
    return true;
  }

  // leaving the screen with a round under way keeps it for when the mode opens again, its time stopped
  $effect(() => () => {
    clearTimeout(waiting);
    // what is on its way for this screen (a save's next round, words) lands nowhere: the save itself still goes
    generation++;
    if (round.startTime === null || busy) return;
    round.pause(round.lastKey ?? performance.now());
    stash({
      source,
      round,
      extras: { ...extras },
      cols,
      starts,
      missed: asked[0] ?? missed,
      letters: { ...app.liveLetters },
    });
    round = new Round(draw);
  });

  const lights = $derived(guide && !ended);
  const kbShown = $derived(app.keyboard[source.mode]);
  // in a narrow window a message has the row to itself: beside the count it would run down over the text
  const aside = $derived(saving || late || pause === "away" ? "max-sm:hidden!" : "");

  // what the last round changed stays on the keys until the first key of the next one
  const last = $derived(started ? null : shown);
  // the space bar counts the round, the words typed or the seconds of a sprint. Before its first key it is the way to the
  // settings of the round, where a mode has them, or says what the round is for
  const count = $derived(
    length.kind === "time"
      ? { fill: started && length.n ? 1 - left / length.n : 0, cars: length.n || undefined, label: `${started ? left : length.n} ${T.live.seconds}` }
      : { fill: typed / length.n, cars: length.n, label: `${typed} / ${T.round.words(length.n)}` },
  );
  const bar = $derived(started ? undefined : settings?.bar(told ? null : last, setUp));
  const keysNow = $derived(caps(last, false, started));

  const corner = $derived<Corner>({ key: "tab", name: T.result.again, press: begin });

  board(Layer.screen, () => ({
    caps: keysNow,
    label,
    next: lights ? next : "",
    shown: kbShown,
    pull: () => app.toggleKeyboard(source.mode),
    corner,
    space: bar ?? (started ? null : note?.()) ?? count,
    counted: true,
    event: last ?? undefined,
  }));

  /** said is the numbers of the last round, a missing one left out. */
  const said = $derived(
    numbers.flatMap((kind) => {
      const value = shown && VALUE[kind](shown.round);
      return value === null ? [] : [{ kind, value: MEASURE[kind].whole(value) }];
    }),
  );

  // the letter to type has its finger's colour, as its key has. Set on that one element and not in every letter's class,
  // so a key press updates two letters, not the whole text
  $effect(() => {
    const el = lights ? spans[pos] : undefined;
    if (!el) return;
    el.style.color = fingerColor(next);
    return () => {
      el.style.color = "";
    };
  });

  $effect(() => land(shown));
  // leaving the screen ends the focus too
  $effect(() => () => {
    app.focus = false;
    land(null);
  });

  // Each kind of mistake has its own look (app.css): a wrong letter is the one that was typed, on a red line; a letter left
  // out stays pale, with a dash in its place; letters too many stand small over the gap after their word
  const LETTER: Record<Mark, string> = {
    [Mark.Untyped]: "text-muted",
    [Mark.Right]: "text-ink",
    [Mark.Wrong]: "text-bad flaw",
    [Mark.Skipped]: "text-muted missed",
  };
</script>

<div class="flex h-full flex-col" data-text-block>
<section class="round @container relative flex w-full flex-none flex-col" aria-label={T.name.text} aria-describedby="controls" aria-busy={busy}>
  <span id="controls" class="sr-only">{T.name.controls}</span>
  <!-- a screen reader says the numbers of a round once, when they come -->
  <span class="sr-only" aria-live="polite">{[...said.map((m) => `${MEASURE[m.kind].label()} ${m.value} ${MEASURE[m.kind].unit()}`), shown?.best ? T.stats.record : ""].filter(Boolean).join(", ")}</span>
  <!-- The head row, from its left: the speed and accuracy of the last round until the next one starts, the count of the
       round where the space bar does not show it, and what the round waits for: the typist, the next words or its save.
       Its height is fixed (app.css, --head-room), so the text under it never moves -->
  <div class="flex h-(--head-room) items-baseline gap-6 font-mono text-sub">
    <div class="contents text-lg whitespace-nowrap">
      {#if last}
        <span class="tick mt-0.5 flex flex-none items-baseline gap-5" data-last-round>
          {#each said.slice(0, 2) as { kind, value } (kind)}
            <!-- svelte-ignore a11y_no_noninteractive_tabindex (it takes the focus to show its tip) -->
            <span class="rounded-sm outline-offset-4" role="img" aria-label="{MEASURE[kind].label()}: {value} {MEASURE[kind].unit()}" tabindex="0" use:tip={T.result.tip[kind]}
              ><b class="text-2xl leading-7 font-semibold {kind === numbers[0] ? 'text-accent-line' : 'text-ink'}">{value}</b><span class="text-sm {kind === 'speed' ? 'ml-1.5' : 'ml-0.5'}">{MEASURE[kind].unit()}</span
              ></span
            >
          {/each}
          {#if last.best}<span class="flex items-baseline gap-1.5 text-sm"><span class="size-3 self-center rounded-full border-[2.5px] border-accent-line"></span>{T.stats.record}</span>{/if}
        </span>
      {:else}
        <!-- the count is on the space bar; it is here where the board is hidden, or too small to read, and as there only
             once a round with settings has begun -->
        <span class="tick h-8 flex-none items-center {kbShown ? 'hidden upright:flex' : 'flex'} {bar ? 'invisible' : ''} {aside}" data-count>{count.label}</span>
      {/if}
      {#if brief}<span class="h-8 flex-none items-center {kbShown ? 'hidden tiny:flex' : 'flex'} {aside}">{@render brief()}</span>{/if}
    </div>
    <span class="mt-1.5 min-w-0 font-ui text-sm font-medium" aria-live="polite">
      {#if saving}<span class="tick block">{T.save.saving}</span
        >{:else if late}<span class="tick block">{T.pause.words}</span
        >{:else if pause === "away"}<span class="tick block">{back ? T.pause.kept : T.pause.away}</span>{/if}
    </span>
  </div>
  <!-- a little wider than the text, so the caret is whole before its first letter -->
  <div
    bind:this={box}
    class="typed relative -mr-4 -ml-2 overflow-hidden pr-4 pl-2 sharp-layer [contain:layout_paint]"
    style:height="calc(var(--lines) * 1lh)"
    data-text-window
  >
    <span bind:this={cell} class="invisible absolute" aria-hidden="true">0</span>
    {#key texts}
      <!-- one line tall, so a new line moves it by a percent of itself; the caret is in it and moves with its line -->
      <div bind:this={slide} class="slide relative h-[1lh]" class:glides={shownLines > 1} style:--scroll={scroll}>
        <!-- before the letters in the page, so under their ink. None without a text (the server did not answer): there is
             nothing to type -->
        {#if chars.length}<Caret col={pos - (starts[row] ?? 0)} {row} line="{cols} {row}" />{/if}
        <div class="relative whitespace-pre {texts > 1 ? 'appear' : ''}" data-text>
          {#each chars as ch, i (i)}{#if firsts.has(i)}<br />{/if}{#if extras[i]?.length}<span class="extra {firsts.has(i + 1) || i === chars.length - 1 ? 'last' : ''}">{extras[i].join("")}</span
              >{/if}<span bind:this={spans[i]} class={LETTER[marks[i] ?? Mark.Untyped]} data-m={marks[i]}>{slips[i] || ch}</span
            >{/each}
        </div>
      </div>
    {/key}
  </div>
  <!-- the page's keys, small, where the board is hidden or too small to read -->
  <div class="appear h-(--small-keys) [animation-delay:90ms] gap-3 pt-6 {keysHidden() ? 'flex' : 'hidden upright:flex'}">
    <div class="w-[82px] flex-none"><CornerKey {...corner} small /></div>
    {#if bar}<SettingsKey {bar} on={setting} {close} />{/if}
  </div>
</section>
{#if setting && settings}<settings.layer {close} />{/if}
</div>

<style>
  .slide {
    translate: 0 round(var(--scroll) * -100%, 1px / var(--zoom)); /* whole pixels, as the caret in it */
  }
  /* where only one line is shown the next one is there at once: else the caret would be out of sight on its way in */
  .glides {
    transition: translate 140ms var(--ease);
  }
</style>
