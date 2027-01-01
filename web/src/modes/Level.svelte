<script lang="ts">
  // The row over Reinforce's text: the level and how many of the most common words it has (practice.ts, internal/levels). A
  // level just passed stays, full, until the next round is there.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { marks } from "./marks.svelte";

  const { finished: _ }: { finished: boolean } = $props();

  const at = $derived(marks.passed ?? app.practice?.standing.level);
  const words = $derived(at && app.practice?.wordLevels[at - 1]);
  const fill = $derived(marks.passed ? 100 : (marks.fill ?? app.practice?.standing.fill ?? 0));
</script>

{#if at}
  <div class="row" data-standing>
    <b data-level>{T.level.at(at)}</b><span class="percent" role="progressbar" aria-label={T.level.at(at)} aria-valuenow={fill}>{fill}%</span><span class="completed">{T.level.completed}</span>{#if words}<span class="words">{T.level.words(words)}</span>{/if}
  </div>
{/if}

<style>
  .row {
    display: flex;
    height: calc(30px * var(--label));
    align-items: baseline;
    gap: 14px;
    color: var(--sub);
    font: 500 calc(15px * var(--label)) / calc(30px * var(--label)) var(--font-ui);
    white-space: nowrap;
  }
  b,
  .percent {
    font-size: calc(20px * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  b {
    color: var(--ink);
  }
  .percent {
    color: var(--good-round);
  }
  /* the number and its word are one thing */
  .completed {
    margin-left: -7px;
  }
  .words {
    margin-left: auto;
  }
</style>
