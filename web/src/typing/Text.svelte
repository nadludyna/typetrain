<script lang="ts">
  // The text to type and the caret in it, as the sheet has them (sheet.svelte.ts). It measures how much text the window has
  // room for. The look of the letters is in app.css (typed).
  import { tick, untrack } from "svelte";
  import { aimInkOf, inkOf } from "../core/keys";
  import { columns } from "../core/lines";
  import { EASE, reduced } from "../core/motion";
  import { type Back, Mark } from "../core/round";
  import type { Source } from "../modes/source";
  import type { Stumble } from "../modes/stumble";
  import Caret from "./Caret.svelte";
  import type { Sheet } from "./sheet.svelte";

  let { sheet, pos, aim, away, quick }: {
    sheet: Sheet;
    /** the letter to type */
    pos: number;
    /** the letter the words of the round were chosen for (Learn) */
    aim: ReturnType<NonNullable<Source["aim"]>>;
    /** out of sight: the round's result stands in its place */
    away: boolean;
    /** the text was asked for with Tab */
    quick: boolean;
  } = $props();

  const WORDS_MS = 120; // new words at the end of the text fade in
  const FLY_MS = 650; // the letters of a stumble go from their word to the new one
  const BACK_MS = 420; // a word with a mistake goes to the end of the text: sooner there, as it may be the next to type

  let box = $state<HTMLDivElement>();
  let slide = $state<HTMLDivElement>();
  let cell = $state<HTMLElement>(); // one character of the text, to measure

  const row = $derived(sheet.rowOf(pos));
  const scroll = $derived(sheet.scrollAt(row));

  /** measure reads how many characters and lines the window has room for. On a change the text is set anew, at once: a
   * glide from the old place would show the caret outside the lines or away from its letter. */
  function measure() {
    if (!box?.clientWidth || !cell) return; // the screen is hidden
    const style = getComputedStyle(box);
    const width = box.clientWidth - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight);
    const cols = columns(width, Number.parseFloat(getComputedStyle(cell).width));
    if (!sheet.fit(cols, Number(style.getPropertyValue("--lines")))) return;
    void tick().then(() => {
      for (const glide of slide?.getAnimations({ subtree: true }) ?? []) glide.finish();
    });
  }
  $effect(() => {
    if (!box || !cell) return;
    untrack(measure); // before the first text comes
    const watch = new ResizeObserver(measure);
    watch.observe(box);
    watch.observe(cell); // larger letters in the same place
    return () => watch.disconnect();
  });

  interface Place {
    col: number;
    row: number;
  }
  interface Flight {
    letters: string;
    from: Place;
    to: Place;
  }
  /** what is on its way to the end of the text: the letters of a stumble, to the word chosen for them, or the words that
   * had a mistake, to where they stand again */
  let flights = $state.raw<Flight[]>([]);
  let back = $state(false); // they are words with a mistake
  let sky = $state<HTMLElement>();
  let lands = 0; // when the letters of a stumble are there

  function placeOf(i: number): Place {
    const at = sheet.rowOf(i);
    return { row: at, col: i - (sheet.starts[at] ?? 0) };
  }
  const inSight = ({ row }: Place) => row >= scroll && row < scroll + sheet.room;

  /** fadeIn fades in the letters from this one on: words that came while typing. Only those in sight: the text goes on
   * below the lines shown. The letters of a stumble first go to the word chosen for it, and it grows around them. Words
   * that come back after a mistake can be typed at once, while they are seen to come from where they were typed. */
  export async function fadeIn(from: number, { stumble, back: words }: { stumble?: Stumble; back: Back[] }) {
    if (reduced()) return;
    const coming = words
      .map((w) => ({ letters: w.word, from: placeOf(w.from), to: placeOf(w.to) }))
      .filter((w) => inSight(w.from) && inSight(w.to));
    if (coming.length) {
      flights = coming;
      back = true;
    }
    const at = stumble ? [...sheet.chosen].find((i) => i >= from) : undefined;
    const way = stumble && at !== undefined ? { from: placeOf(stumble.at), to: placeOf(at) } : null;
    const flies = way && stumble && !flights.length && inSight(way.from);
    if (flies) {
      flights = [{ letters: stumble.letters, ...way }];
      back = false;
      lands = performance.now() + FLY_MS;
    }
    await tick();
    const below = sheet.starts[Math.ceil(scroll + sheet.room)] ?? sheet.chars.length;
    const all = [...(slide?.querySelectorAll<HTMLElement>("[data-m]") ?? [])];
    // a word that comes during a flight is not there before the one the flight is for
    const delay = Math.max(0, lands - performance.now());
    for (const [n, letter] of all.slice(from, below).entries()) {
      if (flies && sheet.chosen.has(from + n)) {
        letter.animate({ opacity: [0, 0] }, delay);
        light(letter, { delay, duration: WORDS_MS * 2 });
      } else letter.animate({ opacity: [0, 1] }, { duration: WORDS_MS, delay, easing: EASE, fill: "backwards" });
    }
    if (coming.length) fly(BACK_MS);
    if (!flies) return;
    for (let i = stumble.at; i < stumble.at + stumble.letters.length; i++)
      if (sheet.clean[i]) light(all[i], { duration: FLY_MS });
    fly(FLY_MS);
  }

  /** light shows a letter in its finger's colour, which goes over to the one it has. */
  function light(letter: HTMLElement | undefined, timing: KeyframeAnimationOptions) {
    letter?.animate([{ color: inkOf(letter.textContent), offset: 0 }], { ...timing, easing: "ease-in" });
  }

  /** fly takes the letters down into the gap under their line, where they are small enough to cover no other letter, and
   * along it. They are as many cells wide as they are letters, so the places are parts of their own size. */
  function fly(duration: number) {
    const now = flights;
    let last: Animation | undefined;
    for (const [n, { letters, from, to }] of now.entries()) {
      const flying = sky?.children[n];
      const [start, end] = [from, to].map(({ col }) => `${(col / letters.length) * 100}%`);
      last = flying?.animate(
        [{ translate: start }, { translate: start, offset: 0.25, easing: "cubic-bezier(0.5, 0, 0.3, 1)" }, { translate: end }],
        duration,
      );
      const gap = `0 ${(from.row + 0.5) * 100}%`;
      flying?.firstElementChild?.animate(
        [
          { translate: `0 ${from.row * 100}%`, scale: 1, opacity: 0 },
          { translate: gap, scale: 0.6, opacity: 1, offset: 0.25 },
          { translate: gap, scale: 0.6, opacity: 1, offset: 0.65 },
          // the word is there already, and may be typed by now: what comes fades into it
          { translate: `0 ${to.row * 100}%`, scale: 1, opacity: back ? 0 : 1 },
        ],
        { duration, easing: "ease-in-out" },
      );
    }
    const over = () => {
      if (flights === now) flights = [];
    };
    if (last) last.onfinish = over;
    else over(); // another text has come meanwhile
  }
  // a new text has nothing of the last one on its way
  $effect(() => {
    sheet.texts;
    flights = [];
    lands = 0;
  });

  /** bringIn scrolls the text into the window: zoomed in far, it may be below the edge. */
  export function bringIn() {
    box?.scrollIntoView({ block: "nearest" });
  }

  // Each kind of mistake has its own look (app.css): a wrong letter is the one that was typed, in red on a soft red
  // patch; a letter left out stays pale on the same patch; letters too many stand small over the gap after their word
  const LETTER: Record<Mark, string> = {
    [Mark.Untyped]: "text-muted",
    [Mark.Right]: "text-ink",
    [Mark.Wrong]: "text-bad flaw",
    [Mark.Skipped]: "text-muted missed",
  };
</script>

<!-- a little wider than the text, so the caret is whole before its first letter -->
<div
  bind:this={box}
  class={["typed relative -mr-4 -ml-2 overflow-hidden pr-4 pl-2 sharp-layer [contain:layout_paint]", { away }]}
  style:height="calc(var(--lines) * 1lh)"
  data-text-window
>
  <span bind:this={cell} class="invisible absolute" aria-hidden="true">0</span>
  {#key sheet.texts}
    <!-- one line tall, so a new line moves it by a percent of itself; the caret is in it and moves with its line -->
    <div bind:this={slide} class={["slide relative h-[1lh]", { glides: sheet.room > 1 }]} style:--scroll={scroll}>
      <!-- before the letters in the page, so under their ink. None without a text (the server did not answer): there is
           nothing to type -->
      {#if sheet.chars.length}<Caret col={pos - (sheet.starts[row] ?? 0)} {row} line="{sheet.cols} {row}" />{/if}
      {#if flights.length}
        <span bind:this={sky} class={["sky", { back }]} aria-hidden="true"
          >{#each flights as { letters }, n (n)}<span class="flying"
              ><span>{#each letters as ch, i (i)}<span style:color={back ? undefined : inkOf(ch)}>{ch}</span>{/each}</span></span
            >{/each}</span
        >
      {/if}
      <div class="relative whitespace-pre {sheet.texts < 2 ? '' : quick ? 'quick' : 'soft'}" style:--aim={aim?.ink} style:--lit={aim?.lit} data-text>
        {#each sheet.chars as ch, i (i)}{const mark = $derived(sheet.marks[i] ?? Mark.Untyped)}{const chosen = $derived(sheet.chosen.has(i))}{#if sheet.breaks.has(i)}<br />{/if}{#if sheet.extra[i]?.length}<span class="extra {sheet.breaks.has(i + 1) || i === sheet.chars.length - 1 ? 'last' : ''}">{sheet.extra[i].join("")}</span
            >{/if}<span class={[LETTER[mark], (chosen || ch === aim?.letter) && (mark ? mark === Mark.Right && sheet.clean[i] && "lit" : "aim"), sheet.back >= 0 && i >= sheet.back && !mark && "back"]} style:--aim={chosen ? aimInkOf(ch) : undefined} style:--lit={chosen ? inkOf(ch) : undefined} data-m={mark}>{sheet.slips[i] || ch}</span
          >{/each}
      </div>
    </div>
  {/key}
</div>

<style>
  /* the last letter is seen typed before the result takes the text's place */
  .away {
    visibility: hidden;
    opacity: 0;
    transition:
      opacity 130ms linear,
      visibility 0s 130ms;
  }
  /* a new text comes up softly, and can be typed at once; one that Tab asked for is there sooner */
  .soft {
    animation: fade 240ms 40ms ease-out backwards;
  }
  .quick {
    animation: fade 90ms ease-out backwards;
  }
  .sky.back {
    color: var(--bad);
  }
  .flying {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    pointer-events: none;
  }
  .flying > span {
    display: block;
    height: 1lh;
  }
  .slide {
    translate: 0 round(var(--scroll) * -100%, var(--dot)); /* whole pixels, as the caret in it */
  }
  /* where only one line is shown the next one is there at once: else the caret would be out of sight on its way in */
  .glides {
    transition: translate 110ms var(--ease);
  }
</style>
