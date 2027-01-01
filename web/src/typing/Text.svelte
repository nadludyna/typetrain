<script lang="ts">
  // The text to type and the caret in it, as the sheet has them (sheet.svelte.ts). It measures how much text the window has
  // room for. The look of the letters is in app.css (typed).
  import { tick, untrack } from "svelte";
  import { columns } from "../core/lines";
  import { EASE, reduced } from "../core/motion";
  import { Mark } from "../core/round";
  import type { Source } from "../modes/source";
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

  const WORDS_MS = 150; // new words at the end of the text fade in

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

  /** fadeIn fades in the letters from this one on: words that came while typing. Only those in sight: the text goes on
   * below the lines shown. */
  export async function fadeIn(from: number) {
    if (reduced()) return;
    await tick();
    const below = sheet.starts[Math.ceil(scroll + sheet.room)] ?? sheet.chars.length;
    for (const letter of [...(slide?.querySelectorAll("[data-m]") ?? [])].slice(from, below))
      letter.animate([{ opacity: 0 }, { opacity: 1 }], { duration: WORDS_MS, easing: EASE });
  }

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
      <div class="relative whitespace-pre {sheet.texts < 2 ? '' : quick ? 'quick' : 'soft'}" style:--aim={aim?.ink} style:--lit={aim?.lit} data-text>
        {#each sheet.chars as ch, i (i)}{const mark = $derived(sheet.marks[i] ?? Mark.Untyped)}{#if sheet.breaks.has(i)}<br />{/if}{#if sheet.extra[i]?.length}<span class="extra {sheet.breaks.has(i + 1) || i === sheet.chars.length - 1 ? 'last' : ''}">{sheet.extra[i].join("")}</span
            >{/if}<span class={[LETTER[mark], ch === aim?.letter && (mark ? mark === Mark.Right && sheet.clean[i] && "lit" : "aim"), sheet.back >= 0 && i >= sheet.back && !mark && "back"]} data-m={mark}>{sheet.slips[i] || ch}</span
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
      opacity 220ms linear,
      visibility 0s 220ms;
  }
  /* a new text comes up softly, and can be typed at once; one that Tab asked for is there sooner */
  .soft {
    animation: fade 420ms 60ms ease-out backwards;
  }
  .quick {
    animation: fade 90ms ease-out backwards;
  }
  .slide {
    translate: 0 round(var(--scroll) * -100%, var(--dot)); /* whole pixels, as the caret in it */
  }
  /* where only one line is shown the next one is there at once: else the caret would be out of sight on its way in */
  .glides {
    transition: translate 140ms var(--ease);
  }
</style>
