<script lang="ts">
  // The row over Reinforce's text: the level, how full it is, and how many of the most common words it has. The words typed
  // right fill it (practice.ts, internal/levels), so there is nothing to press: it has the blue of the bars that add to it.
  // A level just passed stays, full, until the next round is there.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { marks } from "./marks.svelte";

  // the scale under the bar, as on a thermometer: a tick for every 5%, a long one with its number for every round of 25 words
  const TICKS = Array.from({ length: 21 }, (_, i) => i * 5);

  const { finished: _ }: { finished: boolean } = $props();

  const at = $derived(marks.passed ?? app.practice?.standing.level);
  const words = $derived(at && app.practice?.wordLevels[at - 1]);
  const fill = $derived(marks.passed ? 100 : (marks.fill ?? app.practice?.standing.fill ?? 0));
</script>

{#if at}
  <div class="row" data-standing>
    <p class="here"><b data-level>{T.level.at(at)}</b>{#if words}<span class="words">{T.level.words(words)}</span>{/if}<span class="gauge"><span class="track" role="progressbar" aria-label={T.level.at(at)} aria-valuenow={fill}><i style:scale="{fill / 100} 1"></i></span><span class="ticks" aria-hidden="true">{#each TICKS as tick (tick)}<i class={{ long: tick % 25 === 0 }} style:left="{tick}%">{#if tick % 25 === 0}<span>{tick}%</span>{/if}</i>{/each}</span></span></p>
  </div>
{/if}

<style>
  /* it stands over the text, with its foot near it: the air of the row is over it, under the header */
  .row {
    display: flex;
    height: var(--top-row);
    align-items: flex-end;
    padding-bottom: calc(8px + var(--near)); /* the tray of the text reaches 8px into the row */
    --near: 14px;
    color: var(--sub);
    font: 500 calc(16px * var(--label))/calc(20px * var(--label)) var(--font-ui);
    white-space: nowrap;
  }
  /* what level it is, and under it how full, as wide as the text */
  .here {
    display: flex;
    width: 100%;
    flex-wrap: wrap;
    align-items: baseline;
    justify-content: space-between;
    row-gap: 8px;
  }
  b {
    color: var(--ink);
    font-size: calc(20px * var(--label));
    font-weight: 600;
  }
  .gauge {
    width: 100%;
  }
  /* every word typed right moves it on */
  .track {
    display: block;
    height: 6px;
    overflow: hidden;
    border-radius: 3px;
    background: var(--ghost);
  }
  .track i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--good-round);
    transform-origin: left;
    transition: scale 200ms var(--ease);
  }
  /* its ends are in from the round corners of the bar */
  .ticks {
    position: relative;
    display: block;
    height: calc(8px + 11px * var(--label));
    margin: 3px 2px 0;
  }
  .ticks i {
    position: absolute;
    width: var(--dot);
    height: 3px;
    margin-left: calc(var(--dot) / -2);
    background: color-mix(in srgb, var(--faint) 70%, transparent);
  }
  .ticks .long {
    height: 6px;
    background: var(--faint);
  }
  .ticks span {
    position: absolute;
    top: 8px;
    left: 50%;
    color: var(--sub);
    font-size: calc(11px * var(--label));
    font-style: normal;
    font-weight: 500;
    line-height: 1;
    font-variant-numeric: tabular-nums;
    translate: -50%;
  }
  .ticks i:first-child span {
    left: -2px;
    translate: none;
  }
  .ticks i:last-child span {
    right: -2px;
    left: auto;
    translate: none;
  }
  @media (max-height: 47.49em) {
    .row {
      --near: 10px;
    }
  }
  /* no room for the numbers: the ticks go without them */
  @media (max-height: 36em) {
    .ticks {
      height: 6px;
    }
    .ticks span {
      display: none;
    }
  }
  @media (max-width: 24.99em) and (orientation: portrait) {
    .words {
      display: none;
    }
  }
</style>
