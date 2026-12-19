<script lang="ts">
  // The typing screen every mode shares: the text, the caret, the round's
  // progress and the keyboard. Its words come from a Source (modes/); the
  // rules of a press are in core/round.ts.
  import { type Snippet, tick, untrack } from "svelte";
  import { fingerColor, letterOf } from "../core/keys";
  import { EASE, ms, reduced } from "../core/motion";
  import { type Pause, pauseAfter } from "../core/pause";
  import { ApiError } from "../core/api";
  import { type Draw, Mark, Round } from "../core/round";
  import { app } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts.svelte";
  import { type RoundResult, reachedGoal } from "../modes/result";
  import Result from "../modes/Result.svelte";
  import Chip from "../modes/Chip.svelte";
  import { changeChip, MEASURE } from "../modes/look";
  import { stash, unstash } from "../modes/kept";
  import type { Card, Piece, Source } from "../modes/source";
  import { toast } from "../ui/messages.svelte";
  import Picker from "../ui/Picker.svelte";
  import Board from "./Board.svelte";

  /** a letter's box in the text */
  type Spot = { x: number; y: number; w: number; h: number };
  /** where a letter's ink begins and ends from its box's left edge; none for a space */
  type Ink = { l: number; r: number } | null;

  let {
    source,
    open = null,
    focus = "",
    after,
    top,
    under,
    brief,
  }: {
    source: Source;
    open?: Set<string> | null;
    /** focus: a letter the text draws bolder wherever it comes (Learn's newest) */
    focus?: string;
    after: (c: Card) => Promise<void>;
    /** top: the mode's line, the upper part of the text's block: it stands on the text and moves with it */
    top?: Snippet;
    /** under: what the mode sets for a round (Reinforce's goal, kind, difficulty), over the text until its first key */
    under?: Snippet;
    /** brief: the mode's rail summed up in a line beside the count, where a tiny window has no room for the rail */
    brief?: Snippet;
  } = $props();

  // lines shown: as many as the window's height has room for beside the keyboard, three, two or one (app.css,
  // --lines), with or without the keyboard, so the text stands in the same place in every mode. With three, once the
  // first line is typed the line you type is the middle one, the typed line over it, the next under it; with fewer,
  // the line you type is the first. The words loaded ahead (three portions) always fill the third
  let lines = 3;
  const SAVING_MS = 400; // a round's save that takes longer says "saving": on a fast connection nothing flickers
  const WORDS_MS = 150; // a portion's words fading in at the end of the text
  const NEW_MS = 180; // a new round's text coming in

  let round: Round;
  let chars = $state<string[]>([]);
  let marks = $state<Mark[]>([]);
  let extras = $state<Record<number, string[]>>({});

  let pos = $state(0);
  let endAt = $state(-1); // the position after the round's last letter, -1 until it is loaded
  let typed = $state(0);
  let started = $state(false);
  let pause = $state<Pause>("");
  let woke = 0; // when a key that typed nothing last ended a pause
  let busy = $state(false);
  let saving = $state(false); // a round's end on its way to the server, for longer than SAVING_MS
  // the last round's result, where the mode has one (Reinforce): one line under the next round's text, until that
  // round is begun; Enter opens it as a screen in the round's place
  let shown = $state<RoundResult | null>(null);
  let opened = $state(false);
  const full = $derived(shown !== null && opened);
  let left = $state(0); // a time round's seconds left
  let queue: Promise<void> = Promise.resolve();
  let fetching = 0; // portions asked for and not in yet: a round is kept only without one on its way
  let missed = -1; // a portion that did not come: asked again when the next one is done, instead of it
  let generation = 0;

  let box = $state<HTMLDivElement>();
  let textEl = $state<HTMLDivElement>();
  let spans: HTMLSpanElement[] = $state([]);
  let caret = $state({ x: 0, y: 0, scroll: 0, w: 0 });
  let caretEl = $state<HTMLSpanElement>();
  // the text's line height, the caret's size and where each letter's ink stands in its box: read once, not on
  // every key
  let metrics: { lineH: number; h: number; w: number; gap: number; ink: (el: HTMLElement | undefined, ch: string) => Ink } | null = null;
  // where each letter stands in the text, read in one pass when the text changes (new words, a letter typed past a
  // word, a new size), not on every key: a key only looks its letter up, so it costs the page no layout
  let spots: Spot[] | null = null;

  const length = $derived(source.length());
  const next = $derived(chars[pos] ?? "");
  // Learn teaches where a letter is typed: in place of the caret a bar under the letter to type, in the colour of the
  // finger that types it, the colour its key and that finger have on the keyboard under the text. Reinforce, typed
  // for speed, keeps the caret
  const bar = $derived(source.mode === "learn");
  const barColor = $derived(next ? fingerColor(next) : "transparent");

  // what the round marks is drawn here
  const draw: Draw = {
    mark: (i, m) => {
      marks[i] = m;
    },
    extras: (at, letters) => {
      extras[at] = letters;
      spots = null; // a wrong letter typed past the word moves the letters after it
    },
  };

  function add(pieces: Piece[]) {
    const from = round.text.length;
    round.append(pieces.map((p) => p.words));
    chars.push(...round.text.slice(from));
    marks.push(...round.marks.slice(from));
    endAt = round.endAt;
    spots = null;
  }

  export async function load() {
    const id = ++generation;
    missed = -1;
    busy = true;
    const l = source.length();
    round = new Round(draw, l.kind === "words" ? l.n : 0);
    try {
      const first = await source.start();
      if (id !== generation) return;
      chars = [];
      marks = [];
      extras = {};
      endAt = -1;
      add(first);
      pos = typed = 0;
      app.liveLetters = {};
      started = false;
      pause = "";
      app.focus = false;
      left = l.kind === "time" ? l.n : 0;
      queue = Promise.resolve();
    } catch {
      toast(T.server);
    } finally {
      if (id === generation) busy = false;
      app.firstText = true;
    }
    await tick();
    instant = true;
    place();
    // a new round in place of one on the page (Tab, or the round's end) comes in as new text, so it reads as new and
    // not as the same words standing still; the screen's own first round comes in with the screen
    if (id === generation && rounds++ > 0 && box && !reduced())
      box.animate([{ opacity: 0, translate: "0 10px" }, { opacity: 1, translate: "0 0" }], { duration: NEW_MS, easing: EASE });
  }
  let rounds = 0;

  // place puts the caret before the letter to type and scrolls the text so
  // its line is the middle of the three (the first, at a round's start): only
  // the caret and the scroll move. It runs once the key's letters are drawn into the page, before the frame is
  // painted: the caret sets off in the very frame its letter turns, never a frame behind it.
  function place() {
    void tick().then(measure);
  }
  /** fadeIn fades in the letters from this one on, once they are in the page: a portion that came while typing. */
  async function fadeIn(from: number) {
    if (reduced()) return;
    await tick();
    for (let i = from; i < spans.length; i++)
      spans[i]?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WORDS_MS, easing: EASE });
  }
  /** fit reads the text's sizes, once: its line, the caret's size (Monkeytype's: 0.1 of the letters' size wide,
   * 1.2 tall), and a letter's ink in its box, read from the font's own shapes. */
  function fit() {
    const s = spans[0];
    if (metrics || !s || !caretEl) return metrics;
    const cs = getComputedStyle(s);
    const fs = parseFloat(cs.fontSize);
    const ctx = document.createElement("canvas").getContext("2d");
    // cached by the letter's classes and the letter: Learn's letter in focus is drawn bolder than the rest, and its
    // ink differs. The classes, not the computed font, are the key: reading the font on every key would force a
    // style recalc before the frame
    const inks = new Map<string, Ink>();
    const ink = (el: HTMLElement | undefined, ch: string) => {
      if (!ctx || !el || !ch.trim()) return null;
      const key = `${el.className}\n${ch}`;
      let k = inks.get(key);
      if (!k) {
        const st = getComputedStyle(el);
        ctx.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
        const m = ctx.measureText(ch);
        k = { l: -m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight };
        inks.set(key, k);
      }
      return k;
    };
    if (box) lines = Number(getComputedStyle(box).getPropertyValue("--lines")) || 3;
    metrics = {
      lineH: parseFloat(cs.lineHeight) || s.offsetHeight,
      h: caretEl.offsetHeight,
      w: caretEl.offsetWidth,
      gap: fs * 0.04,
      ink,
    };
    return metrics;
  }
  /** caretX is where the caret's middle stands before letter i (after the last one at the end): in the gap between
   * the ink of the letters either side, not on the edge of the letter's box, where it would cover the letter's
   * left side; beside a space, clear of the ink of the letter it stands at. */
  function caretX(m: NonNullable<typeof metrics>, sp: Spot[], i: number) {
    const t = sp[i];
    const prev = i > 0 && !extras[i]?.length ? sp[i - 1] : undefined; // letters typed past a word stand between
    const p = prev && (!t || Math.abs(prev.y - t.y) < 1) ? prev : undefined; // the line before ends here
    const pi = p && m.ink(spans[i - 1], chars[i - 1] ?? "");
    const ti = t && m.ink(spans[i], chars[i] ?? "");
    const after = p && pi ? p.x + pi.r : undefined;
    const before = t && ti ? t.x + ti.l : undefined;
    if (after !== undefined && before !== undefined) return (after + before) / 2;
    if (before !== undefined) return before - m.gap - m.w / 2;
    if (after !== undefined) return after + m.gap + m.w / 2;
    if (t) return extras[i]?.length ? t.x + m.w / 2 : t.x;
    const last = sp[sp.length - 1];
    return last ? last.x + last.w : 0;
  }
  function measure() {
    const m = fit();
    if (!m) return;
    if (!spots || spots.length !== chars.length) {
      const drawn = spans.slice(0, chars.length);
      if (drawn.length < chars.length || drawn.some((el) => !el)) return; // not in the page yet
      // read to the fraction of a pixel, in the text's own units: offsetLeft rounds every letter to a whole pixel, and
      // the page scaled up to a big window makes that up to ¾ of a pixel, the caret now on a letter's ink, now off
      if (!textEl) return;
      const base = textEl.getBoundingClientRect();
      const k = base.width ? textEl.offsetWidth / base.width : 1;
      spots = drawn.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: (r.left - base.left) * k, y: (r.top - base.top) * k, w: r.width * k, h: r.height * k };
      });
    }
    const s = spots[Math.min(pos, spots.length - 1)];
    if (!s) return;
    const { lineH, h } = m;
    // the line typed over the line you type, where there are three; with fewer, the line you type is the first
    const scroll = Math.max(0, Math.round(s.y / lineH) - (lines >= 3 ? 1 : 0)) * lineH;
    // the caret stands in the box, not in the text that scrolls: a new line slides the text up under it. It is
    // centred on its letter's height, as Monkeytype's; the bar stands under its letter's box, a gap under it, clear of
    // the tail of a g or a j
    caret = bar
      ? { x: s.x, y: s.y - scroll + s.h + m.gap * 2, scroll, w: s.w }
      : { x: caretX(m, spots, pos), y: s.y - scroll + (s.h - h) / 2, scroll, w: 0 };
    if (instant) requestAnimationFrame(() => (instant = false));
  }
  // a new round's caret and text stand in their place at once; while typing they glide there
  let instant = $state(true);

  // Monkeytype's blink: a soft fade out and in, once a second. It blinks while the round waits for its first key,
  // is lit from that key on while the round is typed, and blinks again once the page comes back (the mouse, a pause
  // away, the round's end, a new round): typing, it does not draw the eye from the letters
  $effect(() => {
    if (!caretEl || bar || reduced() || app.focus) return;
    // each half eases as a CSS keyframe does by default
    const blink = caretEl.animate(
      [{ opacity: 0, easing: "ease" }, { opacity: 1, offset: 0.5, easing: "ease" }, { opacity: 0 }],
      { duration: 1000, iterations: Number.POSITIVE_INFINITY },
    );
    return () => blink.cancel();
  });

  function press(ch: string, now: number) {
    if (busy || round.done) return;
    if (length.kind === "time" && round.elapsed(now) >= length.n * 1000) {
      finish();
      return;
    }
    const at = pos;
    const want = chars[at] ?? "";
    const out = round.type(ch, now);
    if (!out.taken) {
      // a key that types nothing still says the typist is here: the pause's notice goes, and the still time
      // counts from it; the page around stays, as nothing was typed
      if (pause) {
        pause = "";
        woke = now;
      }
      return;
    }
    started = round.startTime !== null;
    pause = "";
    if (!app.focus) app.focus = true; // typing: the page around the text steps back
    pos = round.pos;
    if (out.wordDone) typed = round.wordsTyped;
    if (want !== " " && want !== "") {
      const ok = marks[at] === Mark.Right;
      const [right = 0, all = 0] = app.liveLetters[want] ?? [];
      app.liveLetters[want] = [right + (ok ? 1 : 0), all + 1]; // only what reads this letter redraws
    }
    if (out.portionDone >= 0) more(missed >= 0 ? missed : out.portionDone);
    // the text ran out before the round's end and no words are on their way: none will come (the server is
    // gone), so the round ends with what is typed and is saved, or waits in the browser, instead of being stuck
    const stuck = round.done && !fetching;
    if (out.roundDone || stuck || (source.maxMistakes && round.mistakes >= source.maxMistakes)) finish();
    else place();
  }

  function more(k: number) {
    const id = generation;
    fetching++;
    queue = queue.then(async () => {
      try {
        if (id !== generation) return;
        const pieces = await source.next(k, round);
        if (id === generation) missed = -1;
        if (id === generation && pieces.length) {
          const from = chars.length;
          add(pieces);
          void fadeIn(from);
        }
      } catch {
        toast(T.server);
        if (id === generation) missed = k;
      } finally {
        fetching--;
        // the typist got to the text's end while these words were on their way, and they did not come
        if (id === generation && !fetching && round.done && !busy) finish();
      }
    });
  }

  async function finish() {
    if (busy) return;
    app.focus = false;
    busy = true;
    const id = generation;
    try {
      await queue;
      if (id !== generation) return;
      if (!round.typedSamples().length) {
        busy = false;
        await load();
        return;
      }
      const slow = setTimeout(() => (saving = true), SAVING_MS);
      const a = await source.finish(round).finally(() => {
        clearTimeout(slow);
        saving = false;
      });
      if (!a) {
        // nothing to show: straight on
      } else if (a.show === "strip") {
        shown = a.result;
        opened = false;
        app.speedGoalHit = reachedGoal(a.result);
        // what the round opened (a new letter, the finish) is an event: it is shown at once, not behind a key
        if (a.next) await after(a.next);
      } else await after(a);
    } catch (err) {
      // a round the server turned down is gone; one it could not take now waits in the browser (core/api.ts save)
      toast(err instanceof ApiError && !err.retryable ? T.save.refused : T.save.failed);
    }
    busy = false;
    if (id === generation) await load();
  }

  // A round's result goes only on Tab, to the next round already loaded under it: the typist still typing as the
  // round ends (a sprint's time up mid-word) would skip it unread. Enter, Space or Esc close the opened screen back
  // to its line; a letter does nothing, and the result names the way on.
  function leave(e: KeyboardEvent) {
    if (busy || e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === "Tab") {
      e.preventDefault();
      forget();
      place();
      return;
    }
    if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
      e.preventDefault();
      opened = false;
      place();
      return;
    }
  }
  /** forget drops the last round's result: the next round is begun. */
  function forget() {
    shown = null;
    opened = false;
    app.speedGoalHit = false;
  }

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.code === "Backquote") return;
    if (full) {
      leave(e);
      return;
    }
    // Enter opens the last round's result, while the next round is not begun
    if (shown && e.key === "Enter" && !busy && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      opened = true;
      return;
    }
    if (e.key === "Tab") {
      e.preventDefault();
      // under a result the next round is loaded already: Tab begins it; in a round, it starts the round again
      if (busy) return;
      if (shown) forget();
      else load();
      return;
    }
    if (e.metaKey || ((e.altKey || e.ctrlKey) && e.key !== "Backspace")) return;
    if (e.key === "Backspace") {
      e.preventDefault();
      if (busy) return;
      // with Ctrl, or Option on a Mac, the whole word back
      round.backspace(e.ctrlKey || e.altKey, e.timeStamp || performance.now());
      pause = "";
      pos = round.pos;
      typed = round.wordsTyped;
      place();
      return;
    }
    if (e.key.length !== 1 || e.repeat) return;
    if (e.key === " ") e.preventDefault();
    if (e.getModifierState?.("CapsLock")) {
      toast(T.warn.caps);
      return;
    }
    const ch = letterOf(e);
    if (ch !== " " && !/^[a-z]$/.test(ch)) return;
    if (document.activeElement instanceof HTMLElement && document.activeElement !== document.body) {
      document.activeElement.blur();
    }
    // under a result that holds a key types nothing, only Tab begins the next round; else the key begins it
    if (shown && source.holds) return;
    if (shown) forget();
    press(ch, e.timeStamp || performance.now());
  }

  /** showClock sets a time round's countdown to the time at. */
  function showClock(at: number) {
    if (round.startTime === null) return;
    if (length.kind === "time") left = Math.max(0, Math.ceil(length.n - round.elapsed(at) / 1000));
  }

  // The clock: a time round ends when its time is up. A still moment pauses
  // a words round from its last key and takes that time out (core/pause.ts); the
  // page around the text comes back only once the typist is away, or leaves the page.
  $effect(() => {
    const timer = setInterval(() => {
      if (!round || round.startTime === null || round.lastKey === null || busy) return;
      const now = performance.now();
      // a sprint's clock runs through a still moment: it is a race against the time; leaving the page still stops it
      const p = pause === "away" ? pause : length.kind === "time" ? "" : pauseAfter(now - Math.max(round.lastKey, woke));
      if (p) {
        if (!round.paused) {
          round.pause(round.lastKey);
          showClock(round.lastKey);
        }
        if (p !== pause) pause = p;
        if (p === "away") app.focus = false;
        return;
      }
      showClock(now);
      if (length.kind === "time" && left === 0) finish();
    }, 250);
    const away = () => {
      if (round && round.startTime !== null && !busy) {
        round.pause(performance.now());
        pause = "away";
        app.focus = false;
      }
    };
    window.addEventListener("blur", away);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", away);
    };
  });

  // A new source (another mode, kind, level or list) starts a new round, without the last one's result;
  // the mode's round kept while another mode was open (modes/kept.ts) comes back instead, paused.
  $effect(() => {
    source;
    untrack(() => {
      forget();
      if (!restore()) load();
    });
  });

  function restore(): boolean {
    const k = unstash(source);
    if (!k) return false;
    generation++;
    missed = -1;
    round = k.round;
    round.redraw(draw);
    ({ chars, marks, extras, pos, typed, endAt, left } = k);
    spots = null;
    app.liveLetters = k.letters;
    started = true;
    pause = "away"; // "your round is kept": any key goes on
    queue = Promise.resolve();
    if (round.lastKey !== null) showClock(round.lastKey);
    place();
    return true;
  }

  // leaving the screen with a round under way keeps it for when the mode opens again, its time stopped
  $effect(() => () => {
    // what is on its way for this screen (a save's next round, words) lands nowhere: the save itself still goes
    generation++;
    if (!round || round.startTime === null || round.done || busy || shown || fetching) return;
    round.pause(round.lastKey ?? performance.now());
    stash({
      source,
      round,
      chars: [...chars],
      marks: [...marks],
      extras: { ...extras },

      pos,
      typed,
      endAt,
      left,
      letters: { ...app.liveLetters },
    });
  });


  // The keyboard comes and goes (alt+k): it slides and fades under the text's block (the mode's line
  // and the text, one thing). With it the block stands on the keyboard, which keeps its place at the
  // bottom on every screen; without it the block takes the
  // middle of the room the keyboard left, so the lower half of the screen is not an empty hole (a
  // phone draws no keyboard and keeps the block on top).
  // Both move on the compositor: the block by a transform from where it stood, the keyboard by
  // opacity and a transform. A leaving keyboard is out of the flow at once, so the text moves
  // with it, and stays on the page until it has faded.
  const MOVE_MS = 150;
  const kbShown = $derived(app.keyboard[source.mode]);
  let kbMounted = $state(untrack(() => app.keyboard[source.mode]));
  let section = $state<HTMLElement>();
  let kbEl = $state<HTMLElement>();
  let kbAnim: Animation | undefined;
  let stoodAt = -1;
  let kbHeight = $state(0); // the keyboard's room as it leaves: it keeps its size while it fades
  $effect.pre(() => {
    const show = kbShown;
    untrack(() => {
      if (section) stoodAt = section.offsetTop;
      if (!show && kbEl) kbHeight = kbEl.offsetHeight;
      if (show) kbMounted = true;
    });
  });
  $effect(() => {
    const show = kbShown;
    untrack(() => {
      const el = section;
      if (!el || stoodAt < 0) return; // the first drawing: nothing moves
      const dy = stoodAt - el.offsetTop;
      if (Math.abs(dy) > 1) el.animate([{ translate: `0 ${dy}px` }, { translate: "0 0" }], { duration: ms(MOVE_MS), easing: EASE });
      place(); // the text moved with the keyboard: the caret goes with it
      const k = kbEl;
      if (!k) return;
      kbAnim?.cancel();
      const away = { opacity: 0, translate: "0 16px" };
      const here = { opacity: 1, translate: "0 0" };
      kbAnim = k.animate(show ? [away, here] : [here, away], { duration: ms(show ? MOVE_MS : MOVE_MS * 0.75), easing: EASE, fill: show ? "none" : "forwards" });
      if (!show)
        kbAnim.finished.then(
          () => {
            if (!app.keyboard[source.mode]) kbMounted = false;
          },
          () => {},
        );
    });
  });

  // the letter to type takes its finger's colour: set on that one letter, not through every letter's class, so a key
  // touches two letters, not the whole text
  let nowEl: HTMLElement | undefined;
  $effect(() => {
    const el = bar ? spans[pos] : undefined;
    const color = barColor;
    if (nowEl && nowEl !== el) nowEl.removeAttribute("data-now");
    nowEl = el;
    if (!el) return;
    el.style.setProperty("--finger", color);
    el.setAttribute("data-now", "");
  });

  // leaving the screen ends the focus too
  $effect(() => () => {
    app.focus = false;
    app.lastRound = false;
    app.resultOpen = false;
  });
  $effect(() => {
    app.lastRound = shown !== null && !opened;
    app.resultOpen = shown !== null && opened;
  });

  $effect(() => {
    const onResize = () => {
      metrics = null; // the font size changes on a phone
      spots = null;
      place();
    };
    window.addEventListener("resize", onResize);
    // the letters stand where the font itself puts them: measured again once it is in, not its fallback
    document.fonts.addEventListener("loadingdone", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      document.fonts.removeEventListener("loadingdone", onResize);
    };
  });

  function cls(i: number, m: Mark) {
    if (endAt >= 0 && i >= endAt) return "invisible";
    switch (m) {
      case Mark.Right:
        return "text-ink";
      case Mark.Wrong:
        // struck through as well as red: a mistake reads without its colour too
        return chars[i] === " " ? "bg-bad-soft" : "text-bad line-through decoration-2";
      case Mark.Skipped:
        return "text-muted underline decoration-bad decoration-2 underline-offset-4";
      default:
        return chars[i] === focus ? "text-muted focus" : "text-muted";
    }
  }
</script>


<!-- The text's block: the row over the text (the round's numbers, its switches), the text, then the mode's rail. -->
<!-- an opened result is a screen of its own: the round's block and the keyboard keep their room under it, unseen, so
     the next round stands where this one stood; a narrow window, which flows, gives the result their place instead -->
{#if shown && opened}<div class="py-3 md:absolute md:inset-0"><Result result={shown} /></div>{/if}
<div bind:this={section} class="relative flex flex-col gap-7 max-md:gap-5 short:gap-4 {kbShown ? 'md:mt-auto' : 'md:my-auto'} {full ? 'max-md:hidden md:invisible' : ''}" data-text-block>
<section class="relative flex w-full flex-col gap-2.5" aria-label={T.name.text} aria-busy={busy}>
  <!-- over the text, one row of one height in every mode, everything the round says before you type it. On the left
       the round's numbers: until the next round's first key the last round's speed and accuracy, and what the round
       changed; then how far the round is, the one thing besides the text
       that stays while you type. A sprint's length is a choice until its first letter: then the same place counts its
       seconds down. On the right what the mode sets for the round, until its first key; a pause or the save in its
       place. On a phone the row wraps -->
  <div class="flex min-h-[30px] flex-wrap items-center justify-between gap-x-10 gap-y-2 font-mono text-sub {full ? 'invisible' : ''}">
    <div class="flex h-7 items-center text-lg tabular-nums">
      {#if shown && !started}
        <span class="tick flex items-baseline gap-6 whitespace-nowrap" data-last-round>
          {#each ["speed", "accuracy"] as kind (kind)}
            {@const m = shown.measures.find((x) => x.kind === kind)}
            {#if m}
              <span
                ><b class="text-xl font-semibold text-ink">{Math.round(m.value)}</b><span class="text-sm {kind === 'speed' ? 'ml-1' : ''}">{kind === "speed" ? T.live.wpm : "%"}</span
                ></span
              >
            {/if}
          {/each}
          <!-- what the round changed (a level, the goal, a mistake limit that ended it), said here too -->
          {#each shown.changes.slice(0, 1) as c (c.kind)}<span class="self-center font-ui text-sm"><Chip chip={changeChip(c)} /></span>{/each}
        </span>
      {:else}<!-- a sprint's length, a word with room for its chip under the mouse, stands on the text's edge as the count does -->
        <span class="tick flex items-center {length.kind === 'time' && !started && source.seconds ? '-ml-1.5' : ''}" data-count
          >{#if length.kind === "time" && !started && source.seconds}<Picker
          quiet
          count
          label={T.kind.seconds}
          value={length.n}
          pick={source.seconds.pick}
          options={source.seconds.options.map((n) => ({ value: n, label: `${n} ${T.live.seconds}` }))}
        />
{:else if length.kind === "time"}{started ? left : length.n} {T.live.seconds}{:else}{typed} / {length.n}{/if}</span
        >{/if}
      {#if brief}<span class="ml-6 hidden font-mono text-sub tiny:flex">{@render brief()}</span>{/if}
    </div>
    <div class="grid min-w-0 items-center text-sm font-medium" aria-live="off">
      <span class="flex items-center justify-end transition-opacity duration-150 [grid-area:1/1] max-md:justify-start {saving || pause || started ? 'pointer-events-none opacity-0' : ''}" data-under>
        {@render under?.()}
      </span>
      <span class="pointer-events-none min-w-0 justify-self-end font-ui text-sub [grid-area:1/1] max-md:justify-self-start" aria-live="polite">
        {#if saving}<span class="tick block truncate">{T.save.saving}</span
          >{:else}{#key pause}{#if pause}<span class="tick block truncate">{T.pause[pause]}</span>{/if}{/key}{/if}
      </span>
    </div>
  </div>
  <div
    bind:this={box}
    class="relative overflow-hidden font-mono text-[34px] leading-[1.55] tracking-[0.01em] sharp-layer transition-opacity duration-150 [contain:layout_paint] phone:text-[26px] {pause
      ? 'opacity-60'
      : ''}"
    style:height="calc(var(--lines) * 1.55em)"
  >
    <!-- the caret goes under the letters: where it is wider than the gap between two of them (i and d), their ink
         stays whole over it. Learn's bar is a letter wide: the text's font gives every letter, and a space, one width,
         so a key moves it and never stretches it -->
    {#if bar}<span
        bind:this={caretEl}
        aria-hidden="true"
        data-bar
        class="absolute top-0 left-0 h-[0.12em] rounded-full will-change-transform"
        class:glide={!instant}
        style:width="{caret.w}px"
        style:background={barColor}
        style:translate="{caret.x}px {caret.y}px"
      ></span>{:else}<span
        bind:this={caretEl}
        aria-hidden="true"
        data-caret
        class="caret absolute top-0 left-0 h-[1.2em] w-[0.1em] rounded-full bg-accent-text will-change-transform"
        class:glide={!instant}
        style:translate="calc({caret.x}px - 0.05em) {caret.y}px"
      ></span>{/if}
    <!-- a new line slides the text up a line under the caret, which stays on its line -->
    <div bind:this={textEl} class="relative" class:scroll={!instant} style:translate="0 {-caret.scroll}px" data-text>
      {#each chars as ch, i (i)}{#if extras[i]?.length}<span class="text-bad opacity-60">{extras[i]?.join("")}</span
          >{/if}<span
          bind:this={spans[i]}
          class={cls(i, marks[i] ?? Mark.Untyped)}
          data-m={marks[i]}>{ch}</span
        >{/each}
    </div>
  </div>
</section>
<!-- the mode's rail: under the keyboard where it shows, so the letters stand right over the keys they are typed on;
     under the text where it does not -->
{#if !kbShown}{@render top?.()}{/if}
</div>

{#if kbMounted}<div bind:this={kbEl} class="flex flex-col {kbShown ? 'mt-4 short:mt-0 max-md:mt-auto' : 'pointer-events-none absolute inset-x-0 bottom-0'} {full ? 'max-md:hidden md:invisible' : ''}" style:height={kbShown ? undefined : `${kbHeight}px`}>
    <Board {next} {open} hand={source.mode === "learn"} below={kbShown ? top : undefined} />
  </div>{/if}

<style>
  /* the letter in focus, wherever it comes, a step bolder until it is typed: found at a glance, and in the text's own
     grey, so the one colour in the text is the bar's under the letter to type */
  .focus {
    font-weight: 600;
  }
  /* the letter to type, in its finger's colour over the bar */
  [data-text] > span:global([data-now]) {
    color: var(--finger);
  }
  /* Monkeytype's fast smooth caret: 85 ms in anime.js's inOut(1.25), a gentle in-out, written out point by point.
     It sets off in the frame its letter turns; a key while it glides starts the glide again from where it stands */
  .glide {
    transition: translate 85ms
      linear(0, 0.0281, 0.0669, 0.111, 0.1591, 0.2102, 0.264, 0.3201, 0.3783, 0.4383, 0.5, 0.5617, 0.6217, 0.6799,
        0.736, 0.7898, 0.8409, 0.889, 0.9331, 0.9719, 1);
  }
  /* a new line: the text slides up under the caret once a line, so it takes the page's easing and a little longer */
  .scroll {
    transition: translate 140ms var(--ease);
  }
</style>
