<script lang="ts">
  // The end of a round, in the place of its text, the same in Learn and Reinforce: what the round got and the way on, its
  // numbers, and every word of it, in a colour from the slowest to the fastest, with the letters that were wrong on a soft red patch. The
  // row over it, the line under it and the board stay as the round left them, and nothing goes on by itself: Enter does, or
  // a click.
  import type { Attachment } from "svelte/attachments";
  import { linear } from "svelte/easing";
  import { fade } from "svelte/transition";
  import { ms } from "../core/motion";
  import { T } from "../core/texts";
  import { cardKeys } from "./cardKeys";
  import { whole } from "./look";
  import Go from "../ui/Go.svelte";
  import { tip } from "../ui/tip";
  import type { RoundResult } from "./result";
  import { STEPS, type TypedWord } from "./tally";

  let { result, go, open }: {
    result: RoundResult;
    go: () => void;
    /** false once the next text is there: the result only fades out over it */
    open?: () => boolean;
  } = $props();

  const OUT_MS = 100;
  // px: the letters of the words are as large as lets all of them stand in their place
  const LARGE = 18;
  const SMALL = 11;

  const plain = (word: TypedWord) => word.letters.map(({ char, extra }) => (extra ? "" : char)).join("");
  const missed = $derived(result.words.filter((word) => word.missed).map(plain));

  const fit: Attachment<HTMLElement> = (node) => {
    const watch = new ResizeObserver(() => {
      let size = LARGE;
      do node.style.setProperty("--size", `${size}px`);
      while (node.scrollHeight > node.clientHeight && --size >= SMALL);
    });
    if (card) watch.observe(card); // not the words: their own height follows the letters
    return () => watch.disconnect();
  };

  let card = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => card, () => open?.() ?? true);
</script>

{#snippet number(n: number | string, unit: string)}
  <p><b>{n}</b> {unit}</p>
{/snippet}

<div bind:this={card} class="place" role="status" data-result out:fade|global={{ duration: ms(OUT_MS), easing: linear }}><div class="result">
  <div class="head">
    <h2>{result.title}{#if result.note}{" "}<small>{result.note}</small>{/if}</h2>
    <Go {go} />
  </div>
  <div class="parts">
    <div class="numbers" data-numbers>
      {#if result.round.wpm}{@render number(whole(result.round.wpm), T.live.wpm)}{/if}
      {@render number(`${whole(result.round.accuracy)}%`, T.result.keys)}
      {@render number(T.result.time(result.seconds), T.result.timeUnit(result.seconds))}
    </div>
    <!-- a screen reader gets the words that had a mistake: a colour says nothing to it -->
    {#if missed.length}<p class="sr-only">{T.result.mistakes}: {missed.join(", ")}</p>{/if}
    <div class="all" aria-hidden="true">
      <p class="scale">{T.result.slowest}{#each { length: STEPS } as _, i (i)}<i style:background="var(--pace-{i})"></i>{/each}{T.result.fastest}</p>
      <p class="words" {@attach fit}>{#each result.words as word, i (i)}<span class={["word", { flaw: word.missed }]} data-step={word.step} style:color="var(--pace-{word.step})" {@attach tip(() => (word.wpm ? `${whole(word.wpm)} ${T.live.wpm}` : undefined))}>{#each word.letters as { char, bad, extra }, j (j)}<i class={extra ? "extra" : { bad }}>{extra ? "+" : ""}{char}</i>{/each}</span>{" "}{/each}</p>
    </div>
  </div>
</div></div>

<style>
  .place {
    height: 100%;
    container-type: size;
    /* from the moment the text has gone (typing/Text.svelte, away): the two are never seen together */
    animation: fade 180ms 130ms var(--ease) backwards;
  }
  .result {
    display: flex;
    height: 100%;
    flex-direction: column;
    justify-content: center;
    padding-block: 10px; /* however many words there are, air over the first line and under the last */
    gap: calc(8px * var(--label));
  }
  .head {
    display: flex;
    flex: none;
    align-items: baseline;
    justify-content: space-between;
    gap: 24px;
  }
  h2 {
    min-width: 0;
    color: var(--ink);
    font-size: calc(var(--name) * var(--label));
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: calc(32px * var(--label));
  }
  small {
    margin-left: 10px;
    color: var(--sub);
    font-size: calc(var(--say) * var(--label));
    font-weight: 500;
    letter-spacing: 0;
  }
  .parts {
    display: flex;
    min-height: 0;
    color: var(--sub);
    font-size: calc(var(--say) * var(--label));
    font-weight: 500;
  }
  .numbers {
    flex: none;
    width: calc(196px * var(--label));
    line-height: calc(32px * var(--label));
    white-space: nowrap;
  }
  b {
    color: var(--ink);
    font-size: calc(var(--name) * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  .all {
    display: flex;
    min-width: 0;
    min-height: 0;
    flex: 1;
    flex-direction: column;
    gap: 2px;
  }
  /* what the colours of the words say */
  .scale {
    display: flex;
    flex: none;
    align-items: center;
    gap: 3px;
    font-size: calc(var(--note) * var(--label));
    line-height: calc(22px * var(--label));
  }
  .scale i {
    width: 26px;
    height: 4px;
    border-radius: 2px;
  }
  .scale i:first-of-type {
    margin-left: 7px;
  }
  .scale i:last-of-type {
    margin-right: 7px;
  }
  .words {
    min-height: 0;
    overflow: hidden;
    margin-inline: -5px;
    font-family: var(--font-mono);
    font-size: var(--size);
    line-height: 1.45;
  }
  .word {
    display: inline-block;
    padding-inline: 5px;
    border-radius: 6px;
  }
  .word:hover {
    background: color-mix(in srgb, var(--ink) 9%, transparent);
  }
  .words i {
    font-style: normal;
  }
  /* the ink on the patch of a mistake: a slow word is red too */
  .bad,
  .extra {
    border-radius: 5px;
    background: color-mix(in srgb, var(--bad) 36%, transparent);
    color: var(--ink);
  }
  /* beside the word, not in it */
  .extra {
    margin-left: 0.4ch;
  }
  /* the place of two lines of text */
  @container (max-height: 150px) {
    .result {
      padding-block: 5px;
      gap: 4px;
    }
    .head > :global(.go) {
      font-size: var(--say);
      line-height: 26px;
    }
    h2 {
      font-size: var(--say);
      line-height: 26px;
    }
    small {
      font-size: var(--note);
    }
    .parts {
      font-size: var(--note);
    }
    .numbers {
      width: 146px;
      line-height: 24px;
    }
    b {
      font-size: var(--say);
    }
    .scale {
      font-size: var(--note);
      line-height: 20px;
    }
  }
  /* a narrow window: the numbers beside each other, the words under them, and the way on last */
  @container (max-width: 40rem) {
    .result {
      padding-block: 4px;
      gap: 2px;
    }
    .head {
      display: contents;
    }
    .head > :global(.go) {
      order: 1;
      align-self: start;
    }
    h2 {
      font-size: var(--say);
      line-height: 26px;
    }
    small {
      font-size: var(--note);
    }
    .parts {
      flex-direction: column;
      font-size: var(--note);
    }
    .numbers {
      display: flex;
      width: auto;
      gap: 16px;
      line-height: 22px;
    }
    b {
      font-size: var(--say);
    }
    .scale {
      display: none;
    }
  }
  /* of one line: what the round got, and the way on */
  @container (max-height: 90px) {
    .result {
      padding-block: 0;
    }
    .parts {
      display: none;
    }
  }
  @container (max-height: 52px) and (max-width: 40rem) {
    .result {
      gap: 0;
    }
    h2 {
      font-size: var(--say);
      line-height: 20px;
    }
    .head > :global(.go) {
      padding-block: 0;
    }
  }
  @media (forced-colors: active) {
    .scale {
      display: none;
    }
    .bad {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
  }
</style>
