<script lang="ts">
  // The row over Reinforce's text: the level, how full it is, as a letter of Learn is on the way to 100 %, and how many of
  // the most common words it has. The words typed right fill it (practice.ts, internal/levels), so there is nothing to
  // press: the percent has the blue of the bars that add to it. A level just passed stays, full, until the next round is there.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { marks } from "./marks.svelte";

  const { finished: _ }: { finished: boolean } = $props();

  const at = $derived(marks.passed ?? app.practice?.standing.level);
  const words = $derived(at && app.practice?.wordLevels[at - 1]);
  const fill = $derived(marks.passed ? 100 : (marks.fill ?? app.practice?.standing.fill ?? 0));
  // A completed level stays at 100% while the saved standing already points to the next one.
  const pending = $derived(!marks.passed && fill > (app.practice?.standing.fill ?? 0));
</script>

{#if at}
  <div class="row" data-standing>
    <p class="here"><b data-level>{T.level.at(at)}</b><span class="percent" role="progressbar" aria-label={T.level.at(at)} aria-valuenow={fill}>{fill}%</span>{#if words}<span class="words">{pending ? T.level.save : T.level.words(words)}</span>{/if}</p>
  </div>
{/if}

<style>
  .row,
  .here {
    display: flex;
    align-items: center;
  }
  .row {
    height: calc(30px * var(--label));
    color: var(--sub);
    font: 500 calc(15px * var(--label))/calc(20px * var(--label)) var(--font-ui);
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
  /* as wide with one digit as with two, so the words after it stay in place */
  .percent {
    min-width: 3.1ch;
    color: var(--good-round);
    font-size: calc(20px * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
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
