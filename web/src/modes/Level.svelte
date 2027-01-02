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
    <p class="here"><b data-level>{T.level.at(at)}</b><span class="gauge"><span class="track" role="progressbar" aria-label={T.level.at(at)} aria-valuenow={fill}><i style:scale="{fill / 100} 1"></i></span><span class="ticks" aria-hidden="true">{#each TICKS as tick (tick)}<i class={{ long: tick % 25 === 0 }} style:left="{tick}%">{#if tick % 25 === 0}<span>{tick}%</span>{/if}</i>{/each}</span></span>{#if words}<span class="words">{T.level.words(words)}</span>{/if}</p>
  </div>
{/if}

<style>
  .row,
  .here {
    display: flex;
    align-items: center;
  }
  .row {
    position: relative;
    height: calc(30px * var(--label));
    color: var(--sub);
    font: 500 calc(16px * var(--label))/calc(20px * var(--label)) var(--font-ui);
    white-space: nowrap;
  }
  .here {
    width: 100%;
    align-items: baseline;
    gap: 14px;
  }
  b {
    color: var(--ink);
    font-size: calc(20px * var(--label));
    font-weight: 600;
  }
  .gauge {
    position: relative;
    height: 6px;
    flex: 1;
    align-self: center;
  }
  /* every word typed right moves it on */
  .track {
    display: block;
    height: 100%;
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
  /* in the air under the row, so the bar stays level with the words beside it. The ends are in from its round corners */
  .ticks {
    position: absolute;
    inset: calc(100% + 3px) 2px auto;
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
  /* about the words, not the typist: at the other end of the row */
  .words {
    margin-left: auto;
  }
  /* The scale hangs under the row, so the row goes up a little: the two together are in the middle of their air. A low window
     has less of it, and in a still lower one the ticks go without their numbers. A narrow one has room as it is */
  @media (min-width: 40em) {
    .row {
      top: -4px;
    }
  }
  @media (min-width: 40em) and (max-height: 43.74em) {
    .row {
      top: -7px;
    }
  }
  @media (min-width: 40em) and (max-height: 36em) {
    .row {
      top: -2px;
    }
  }
  @media (max-height: 36em) {
    .ticks span {
      display: none;
    }
  }
  @media (max-width: 47.94em) and (min-height: 41em), (max-width: 47.94em) and (orientation: portrait) {
    .words {
      display: none;
    }
  }
  @media (max-width: 24.99em) and (orientation: portrait) {
    .here {
      align-items: center;
      gap: 10px;
    }
  }
</style>
