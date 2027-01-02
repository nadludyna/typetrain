<script lang="ts">
  // The end of a round, in the place of its text, the same in Learn and Reinforce: what the round got and the way on, and
  // under them its numbers, every word that had a mistake, and the slowest and the fastest of the others. The row over it,
  // the line under it and the board stay as the round left them, and nothing goes on by itself: Enter does, or a click.
  import { linear } from "svelte/easing";
  import { fade } from "svelte/transition";
  import { ms } from "../core/motion";
  import type { Pace } from "../core/round";
  import { T } from "../core/texts";
  import { cardKeys } from "./cardKeys";
  import { whole } from "./look";
  import Go from "../ui/Go.svelte";
  import type { RoundResult } from "./result";

  let { result, go, open }: {
    result: RoundResult;
    go: () => void;
    /** false once the next text is there: the result only fades out over it */
    open?: () => boolean;
  } = $props();

  const OUT_MS = 100;
  // words with a mistake: over so many they take the place of the slowest too, and over so many they are in smaller letters
  const MANY = 9;
  const MOST = 16;

  const missed = $derived(result.flaws.length);

  let card = $state<HTMLElement>();
  cardKeys(() => [{ key: "Enter", go }], () => card, () => open?.() ?? true);
</script>

{#snippet number(n: number | string, unit: string)}
  <p><b>{n}</b> {unit}</p>
{/snippet}

{#snippet paces(name: string, words: Pace[])}
  <div class="part paces">
    <h3>{name}</h3>
    <ul>{#each words as { word, wpm } (word)}<li><span class="word">{word}</span><span>{whole(wpm)} {T.live.wpm}</span></li>{/each}</ul>
  </div>
{/snippet}

<div bind:this={card} class="place" role="status" data-result out:fade|global={{ duration: ms(OUT_MS), easing: linear }}><div class={["result", { many: missed > MANY, most: missed > MOST }]}>
  <div class="head">
    <h2>{result.title}{#if result.note}{" "}<small>{result.note}</small>{/if}</h2>
    <Go {go} />
  </div>
  <div class="parts">
    <div class="part numbers" data-numbers>
      {#if result.round.wpm}{@render number(whole(result.round.wpm), T.live.wpm)}{/if}
      {@render number(`${whole(result.round.accuracy)}%`, T.result.accuracy)}
      {@render number(T.result.time(result.seconds), T.result.timeUnit(result.seconds))}
    </div>
    {#if result.flaws.length}
      <div class="part mistakes">
        <h3>{T.result.mistakes}</h3>
        <p class="words">{#each result.flaws as word, i (i)}<span class="flaw">{#each word as { char, bad, extra }, j (j)}<i class={extra ? "extra" : { bad }}>{extra ? "+" : ""}{char}</i>{/each}</span>{" "}{/each}</p>
      </div>
    {/if}
    {#if result.slowest.length}{@render paces(T.result.slowest, result.slowest)}{/if}
    {#if !result.flaws.length && result.fastest.length}{@render paces(T.result.fastest, result.fastest)}{/if}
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
    --size: calc(17px * var(--label));
    --row: calc(28px * var(--label));
    display: flex;
    height: 100%;
    flex-direction: column;
    justify-content: center;
    gap: calc(14px * var(--label));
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
    font-size: calc(25px * var(--label));
    font-weight: 600;
    letter-spacing: -0.015em;
    line-height: calc(32px * var(--label));
  }
  small {
    margin-left: 10px;
    color: var(--sub);
    font-size: var(--size);
    font-weight: 500;
    letter-spacing: 0;
  }
  /* as high as a name and three rows, whatever the round had: nothing moves from one result to the next */
  .parts {
    display: flex;
    height: calc(22px * var(--label) + 3 * var(--row));
    min-height: 0;
  }
  .part {
    position: relative;
    min-width: 0;
    flex: 1 1 0;
    padding-inline: 28px;
    color: var(--sub);
    font-size: calc(16px * var(--label));
    font-weight: 500;
    line-height: var(--row);
  }
  .part:first-child {
    padding-left: 0;
  }
  .part:last-child {
    padding-right: 0;
  }
  /* the line between two of them, as between the pictures before a stage (screens/Intro.svelte) */
  .part + .part::before {
    content: "";
    position: absolute;
    inset: 0 auto 0 -1px;
    width: 2px;
    background: color-mix(in srgb, var(--ink) 20%, transparent);
    mask: linear-gradient(transparent, #000 25%, #000 75%, transparent);
  }
  .mistakes {
    flex-grow: 1.5;
  }
  .numbers {
    display: flex;
    flex: none;
    width: calc(180px * var(--label));
    flex-direction: column;
    justify-content: space-between;
    white-space: nowrap;
  }
  b {
    color: var(--ink);
    font-size: calc(23px * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  h3 {
    font-size: calc(15px * var(--label));
    line-height: calc(22px * var(--label));
  }
  li {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    white-space: nowrap;
  }
  .word,
  .words {
    color: var(--ink);
    font-family: var(--font-mono);
    font-size: var(--size);
  }
  .word {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .flaw {
    display: inline-block;
    margin-right: 1ch;
  }
  .words i {
    font-style: normal;
  }
  .bad {
    border-radius: 3px;
    background: var(--bad-soft-ink);
    color: var(--bad);
  }
  /* beside the word, not in it: no patch, as over the text */
  .extra {
    margin-left: 0.4ch;
    color: var(--bad);
  }
  .most .words {
    font-size: calc(15px * var(--label));
    line-height: calc(21px * var(--label));
  }
  .many .paces {
    display: none;
  }
  /* the place of two lines of text */
  @container (max-height: 150px) {
    .result {
      --size: 15px;
      --row: 20px;
      gap: 6px;
    }
    h2 {
      font-size: 20px;
      line-height: 26px;
    }
    .parts {
      height: 78px;
    }
    .part {
      padding-inline: 18px;
      font-size: 14px;
    }
    h3 {
      font-size: 14px;
      line-height: 18px;
    }
    b {
      font-size: 17px;
    }
    .numbers {
      width: 130px;
    }
    .most .words {
      font-size: 13px;
      line-height: 16px;
    }
  }
  /* a narrow window: the numbers beside each other, the words under them, and the way on last */
  @container (max-width: 40rem) {
    .result {
      display: grid;
      align-content: center;
      justify-content: start;
      gap: 4px;
    }
    .head {
      display: contents;
    }
    .head > :global(.go) {
      order: 1;
      justify-self: start;
    }
    h2 {
      font-size: 20px;
      line-height: 26px;
    }
    .parts {
      height: auto;
      flex-direction: column;
      gap: 2px;
    }
    .part {
      flex: none;
      padding: 0;
      font-size: 14px;
      line-height: 22px;
    }
    .part::before,
    .paces,
    h3 {
      display: none;
    }
    .numbers {
      width: auto;
      flex-direction: row;
      justify-content: flex-start;
      gap: 16px;
    }
    b {
      font-size: 17px;
    }
  }
  /* of one line: what the round got, and the way on */
  @container (max-height: 90px) {
    .parts {
      display: none;
    }
  }
  @container (max-height: 52px) and (max-width: 40rem) {
    .result {
      gap: 0;
    }
    h2 {
      font-size: 17px;
      line-height: 20px;
    }
    .head > :global(.go) {
      padding-block: 0;
    }
  }
  @media (forced-colors: active) {
    .bad {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
  }
</style>
