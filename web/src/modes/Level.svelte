<script lang="ts">
  // The row over Reinforce's text: the level, how full it is, and how many of the most common words it has. The words typed
  // right fill it (practice.ts, internal/levels), so there is nothing to press: it has the blue of the bars that add to it.
  // A level just passed stays, full, until the next round is there.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { marks } from "./marks.svelte";

  const { finished: _ }: { finished: boolean } = $props();

  const at = $derived(marks.passed ?? app.practice?.standing.level);
  const words = $derived(at && app.practice?.wordLevels[at - 1]);
  const fill = $derived(marks.passed ? 100 : (marks.fill ?? app.practice?.standing.fill ?? 0));
</script>

{#if at}
  <div class="row" data-standing>
    <p class="here"><b data-level>{T.level.at(at)}</b>{#if words}<span class="words">{T.level.words(words)}</span>{/if}<span class="track" role="progressbar" aria-label={T.level.at(at)} aria-valuenow={fill}><i style:scale="{fill / 100} 1"></i></span></p>
  </div>
{/if}

<style>
  /* it stands over the text, with its foot near it: the air of the row is over it, under the header */
  .row {
    display: flex;
    height: var(--top-row);
    align-items: flex-end;
    padding-bottom: calc(8px + var(--near)); /* the tray of the text reaches 8px into the row */
    --near: 18px;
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
    row-gap: 10px;
  }
  b {
    color: var(--ink);
    font-size: calc(20px * var(--label));
    font-weight: 600;
  }
  /* every word typed right moves it on. Three cuts make it four parts, one for each round of a level */
  .track {
    --cut: #000 calc(25% - 2px), transparent 0 calc(25% + 2px), #000 0 calc(50% - 2px), transparent 0 calc(50% + 2px),
      #000 0 calc(75% - 2px), transparent 0 calc(75% + 2px), #000 0;
    width: 100%;
    height: 8px;
    overflow: hidden;
    border-radius: 4px;
    background: var(--ghost);
    mask: linear-gradient(90deg, var(--cut));
  }
  .track i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--good-round);
    transform-origin: left;
    transition: scale 200ms var(--ease);
  }
  @media (max-height: 47.49em) {
    .row {
      --near: 14px;
    }
  }
  @media (max-width: 24.99em) and (orientation: portrait) {
    .words {
      display: none;
    }
  }
</style>
