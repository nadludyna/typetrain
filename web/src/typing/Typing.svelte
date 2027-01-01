<script module lang="ts">
  /** the message that the server is away is about a text that did not come, here or in the mode open before; not about
   * stats or a setting, of which the next words say nothing */
  let unanswered = false;
</script>

<script lang="ts">
  // The typing screen every mode shares: it runs a round from its first words to its result. The words come from a Source
  // (modes/) through a Supply, the rules of a press are in core/round.ts, and the text is on a Sheet, which Text.svelte
  // draws. Under it is the mode's line, and the keys of the board show what to press.
  import { untrack } from "svelte";
  import { VIEW_MS } from "../core/calm.svelte";
  import { letterOf } from "../core/keys";
  import { type Pause, pauseAfter } from "../core/pause";
  import { canRetry, Erased, RETRY_MS } from "../core/api";
  import { type Pace, Round } from "../core/round";
  import { app } from "../core/state.svelte";
  import { keys } from "../core/route.svelte";
  import { T } from "../core/texts";
  import { guide } from "../modes/guide.svelte";
  import { stash, unstash } from "../modes/kept";
  import { whole as rounded } from "../modes/look";
  import type { ModeView } from "../modes/modes";
  import type { Live, RoundResult } from "../modes/result";
  import Result from "../modes/Result.svelte";
  import type { Card, More, Source } from "../modes/source";
  import { dismiss, toast } from "../ui/messages.svelte";
  import { board, Layer } from "./boardState.svelte";
  import { Sheet } from "./sheet.svelte";
  import { Supply } from "./supply";
  import Text from "./Text.svelte";

  let { source, view, after }: {
    source: Source;
    /** what belongs to the mode: its line under the text and its keys */
    view: ModeView;
    /** shows a card and resolves when it is closed */
    after: (c: Card) => Promise<void>;
  } = $props();
  const Line = $derived(view.line);

  const SAVING_MS = 400; // a save, or the next words, that take longer say so: on a fast connection nothing flickers

  // a screen is made for one mode and keeps it (screens/ModeScreen.svelte)
  const sheet = new Sheet(untrack(() => source.mode) === "learn");
  let pos = $state(0);
  let typed = $state(0);
  let started = $state(false);
  let pause: Pause = "";
  let woke = 0; // when a key that typed nothing last ended a pause
  /** the round just finished: it stands in the place of the text until the typist goes on */
  let shown = $state.raw<RoundResult | null>(null);
  let numbers = $state.raw<Live["numbers"]>(null); // of the round being typed, up to its last whole word
  let busy = $state(false);
  let ended = $state(false); // this text's round is over: a text it left in the middle has no key to press
  let saving = $state(false); // a round's end on its way to the server, for longer than SAVING_MS
  let late = $state(false); // the text is typed to its end, or there is none, and the next words are still on their way
  let quick = $state(false); // the text on the screen was asked for with Tab
  let generation = 0;

  let text = $state<Text>();

  const slots = $derived(source.words());
  const next = $derived(sheet.chars[pos] ?? "");

  let paces = $state.raw<Pace[]>([]); // how fast each word was, of the round typed or, until it is begun, of the last one
  /** the letter the words of the round were chosen for (Learn) */
  let aim = $state.raw<ReturnType<NonNullable<Source["aim"]>>>(null);
  /** measureWords is how fast each word was, once one more or one less of them is typed. */
  function measureWords() {
    paces = round.paces();
  }

  // the round being typed. One without words takes no keys: it is here before the first text and after a round's end
  let round = new Round(sheet);
  let supply = supplyOf(round);

  /** begin makes a round of so many words the one being typed; of none, until there is a text. */
  function begin(words = 0) {
    round = new Round(sheet, words);
    supply = supplyOf(round);
  }

  function supplyOf(r: Round) {
    return new Supply({
      next: () => source.next(r),
      current: () => r === round,
      came: (more) => {
        if (!more.words.length) return; // the round has all its words, and the server was not asked
        if (more.served) answered();
        if (r === round) append(more);
      },
      failed: noText,
      // the typist got to the text's end while these words were on their way, and they did not come
      idle: () => round.done && !busy && finish(),
    });
  }

  /** load puts a new round on the screen once its text is there. Until then the round in progress stays as it is: if no
   * text comes, it can still be typed. */
  async function load(tab = false) {
    const id = ++generation;
    clearTimeout(waiting);
    busy = true;
    try {
      const { words } = await source.start();
      answered();
      if (id !== generation) return;
      clear();
      begin(source.words());
      sheet.texts++;
      quick = tab;
      aim = source.aim?.() ?? null;
      round.append(words);
      sheet.add(round);
      guide.stop();
      guide.say(...source.hints(0));
    } catch {
      noText();
      if (id === generation) {
        // the text shown is of a round that has ended: it goes, and the page says that the next one comes by itself
        if (!round.text) {
          clear();
          late = true;
        }
        waiting = setTimeout(() => load(), RETRY_MS);
      }
    } finally {
      if (id === generation) busy = false;
      app.firstText = true;
    }
  }

  let fresh = Number.NEGATIVE_INFINITY; // when Tab last asked for a new text

  /** restart leaves the round that has been begun for one of other words: nothing of it counts, as after a reload. The
   * same words again would let the typist learn a check of Learn by heart. */
  function restart(e: KeyboardEvent) {
    const again = e.repeat || e.timeStamp - fresh < VIEW_MS; // held or hammered: the text stays for a moment
    // before the first letter Tab goes to the page's controls, as anywhere
    if (!again && (round.startTime === null || busy)) return;
    e.preventDefault();
    if (again || busy) return;
    fresh = e.timeStamp;
    late = false;
    void load(true);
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
    sheet.clear();
    pos = typed = 0;
    shown = null;
    numbers = null;
    paces = [];
    started = ended = saving = false;
    pause = "";
    app.focus = false;
  }

  let waiting: ReturnType<typeof setTimeout> | undefined;

  function press(ch: string, now: number) {
    if (busy || round.done) return;
    clearTimeout(waiting);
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
    started = round.startTime !== null;
    pause = "";
    if (!app.focus) {
      app.focus = true;
      text?.bringIn();
    }
    pos = round.pos;
    const word = round.wordsTyped > typed;
    typed = round.wordsTyped;
    if (word) {
      measureWords();
      guide.go();
      if (paces.at(-1)?.clean === false) guide.say(["back", T.guide.back]);
      guide.say(...source.hints(typed));
      const wpm = round.wpm();
      if (wpm !== null) numbers = { wpm, accuracy: round.accuracy() };
    }
    if (out.portionDone >= 0) supply.ask();
    // the words that had a mistake have come back at the end of the text
    if (round.endAt > sheet.chars.length) append({ words: [] });
    // the text ran out before the round's end and no words are on their way: none will come (the server is
    // gone), so the round ends with what is typed and is saved, or waits in the browser, instead of being stuck
    const stuck = round.done && !supply.waiting;
    if (out.roundDone || stuck) finish();
  }

  function append({ words, stumble }: More) {
    const from = sheet.chars.length;
    round.append(words, stumble?.letters);
    sheet.add(round);
    late = false;
    if (stumble) guide.say(["chosen", T.guide.chosen(stumble.letters)]);
    void text?.fadeIn(from, stumble);
  }

  async function finish() {
    if (busy) return;
    app.focus = false;
    busy = ended = true;
    guide.stop();
    late = false;
    const id = generation;
    const done = round;
    numbers = { wpm: done.wpm() ?? 0, accuracy: done.accuracy() };
    // the save may take so long that another round is begun meanwhile (the data erased): then nothing of
    // this one is shown over it
    const passed = () => round !== done && round.text !== "";
    const slow = setTimeout(() => (saving = !passed()), SAVING_MS);
    try {
      // words still on their way are not waited for: they are of no use to this round, and a mode opened meanwhile would
      // leave it unsaved
      const result = await source.finish(done).finally(() => {
        clearTimeout(slow);
        if (!passed()) saving = false;
      });
      if (passed()) return;
      if (result.card) void after(result.card);
      else {
        // nothing goes on by itself: the next text is asked for by the key that says so (Result.svelte)
        shown = result;
        started = busy = false;
        begin(); // it takes no keys
        return;
      }
    } catch (err) {
      // a round the server turned down is gone; one it could not take now waits in the browser (core/api.ts save). One
      // that a reset erased meanwhile is not missed
      if (!(err instanceof Erased)) toast(canRetry(err) ? T.save.failed : T.save.refused);
    }
    if (id !== generation) return;
    // the next text comes under the card: it is there when the card goes
    busy = false;
    begin();
    started = false; // with the round: the line under the text counts the new one, which has no press yet
    await load();
  }

  keys(onKey);
  function onKey(e: KeyboardEvent) {
    if (e.metaKey || ((e.altKey || e.ctrlKey) && e.key !== "Backspace")) return;
    if (e.key === "Tab") {
      restart(e);
      return;
    }
    if (e.key === "Backspace") {
      e.preventDefault();
      if (busy) return;
      // with Ctrl, or Option on a Mac, the whole word back
      round.backspace(e.ctrlKey || e.altKey, e.timeStamp || performance.now());
      pause = "";
      pos = round.pos;
      if (round.wordsTyped < typed) measureWords();
      typed = round.wordsTyped;
      return;
    }
    if (e.key === " ") e.preventDefault();
    if (e.key.length !== 1) return;
    if (e.repeat) return;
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
    press(ch, e.timeStamp || performance.now());
  }

  // The clock. A still moment stops the clock of a words round at its last key
  // (core/pause.ts). That is not announced: the next key goes on as if nothing had happened.
  $effect(() => {
    const timer = setInterval(() => {
      const now = performance.now();
      if (round.startTime === null || round.lastKey === null || busy) return;
      late = round.done && now - round.lastKey >= SAVING_MS;
      const p = pause === "away" ? pause : pauseAfter(now - Math.max(round.lastKey, woke));
      if (p) {
        if (!round.paused) round.pause(round.lastKey);
        // at the end of the text no key goes on until the next words come
        if (p !== pause && !round.done) {
          pause = p;
        }
        if (p === "away") app.focus = false;
      }
    }, 250);
    window.addEventListener("blur", away);
    return () => {
      clearInterval(timer);
      window.removeEventListener("blur", away);
    };
  });

  /** away stops the round: the typist has left for another window, or for a screen opened over the text. */
  function away() {
    if (round.startTime === null || busy) return;
    round.pause(performance.now());
    pause = "away";
    app.focus = false;
  }
  $effect(() => {
    if (!app.resetting) return;
    untrack(away);
  });

  // A new source (another mode, or what its rounds are made of has changed: the choices of modes/modes.ts) starts a new
  // round, without the last one's numbers. The round that a mode kept while another was open comes back, paused.
  $effect(() => {
    source;
    untrack(() => {
      shown = null;
      late = false;
      begin(); // the round of the old source is let go
      if (!restore()) load();
    });
  });

  function restore(): boolean {
    const k = unstash(source);
    if (!k) return false;
    generation++;
    clear();
    aim = source.aim?.() ?? null;
    round = k.round;
    supply = supplyOf(round);
    round.draw = sheet;
    sheet.again(round, k);
    pos = round.pos;
    typed = round.wordsTyped;
    measureWords();
    numbers = typed ? { wpm: round.wpm() ?? 0, accuracy: round.accuracy() } : null;
    started = true;
    pause = "away"; // the next letter or space goes on
    if (k.owed) supply.ask();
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
      cols: sheet.cols,
      starts: sheet.starts,
      held: sheet.held,
      owed: supply.owed,
    });
    begin();
  });

  // While a letter is typed from memory the finger still shows the way: only the key's letter is hidden, until the result
  board(Layer.screen, () => ({
    unnamed: shown ? "" : view.unnamed?.(),
    next: ended || shown ? "" : next,
  }));

  // the line under the text: the numbers of the round, and what it waits for
  const live = $derived<Live>({
    numbers: shown && !started ? shown.round : numbers,
    paces,
    slots,
    typing: started,
    count: `${typed} / ${slots}`,
  });
  const waits = $derived(saving ? T.save.saving : late ? T.pause.words : "");
  /** said is the last round in words: a screen reader reads its numbers once, when they come. */
  const said = $derived(
    shown && !started
      ? [
          shown.round.wpm ? `${T.result.speed} ${rounded(shown.round.wpm)} ${T.live.wpm}` : "",
          `${T.result.accuracy} ${rounded(shown.round.accuracy)} %`,
        ]
          .filter(Boolean)
          .join(", ")
      : "",
  );

  // leaving the screen ends the focus too
  $effect(() => () => {
    app.focus = false;
  });
</script>

<section class="round @container relative flex w-full flex-none flex-col" aria-label={T.name.text} aria-busy={busy} data-text-block>
  <span class="sr-only" aria-live="polite">{said}</span>
  <div class="framed">
    <Text bind:this={text} {sheet} {pos} {aim} away={!!shown} {quick} />
    {#if shown}<div class="result"><Result result={shown} open={() => !!shown} go={() => busy || load()} /></div>{/if}
  </div>
  <Line {live} {waits} />
</section>

<style>
  /* The frame around the text, as wide as the board and with its corners. It reaches over the text's place into the air above
     and below it, so the sizes of the page stay as they are */
  .framed {
    --inset: clamp(12px, 3cqw, 26px);
    position: relative;
    padding-inline: var(--inset);
  }
  .framed::before {
    content: "";
    position: absolute;
    inset: -8px 0;
    border: var(--dot) solid var(--ghost);
    border-radius: var(--corner);
    pointer-events: none;
  }
  .result {
    position: absolute;
    inset: 0 var(--inset);
  }
</style>
