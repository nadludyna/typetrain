<script lang="ts">
  // The line under Learn's text: a place for each word of the round. A word typed right fills its place, in the colour of
  // the letter's finger, and a step of the letter over the text (Path.svelte); the result marks first-attempt misses in red. Before them, the current stage.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { settled, VIEW_MS } from "../core/calm.svelte";
  import Bars from "./Bars.svelte";
  import Line from "./Line.svelte";
  import { inkOf } from "../core/keys";
  import { fillAfter } from "./learn";
  import { marks } from "./marks.svelte";
  import type { LineProps } from "./result";

  let { live, waits }: LineProps = $props();

  const about = $derived(marks.aim);

  // The words count from the level the round was begun with: the stats after it have them already, and come while it is
  // still on the screen
  let stats = $state.raw(app.learn);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.learn;
  });
  const fill = settled(() => {
    const from = stats?.letters.find((l) => l.char === about?.letter)?.level ?? 0;
    return stats ? fillAfter(stats, from, live.typing ? live.paces : []) : null;
  }, VIEW_MS);
  $effect.pre(() => {
    marks.letter = fill();
  });

  const ROUND = { new: 1, memory: 2, check: 3 };
  const HIGH = 0.5; // nothing here is about speed: all of them are as high
  const bars = $derived(live.paces.map(({ word, clean, retried }) => ({
    high: HIGH, miss: !clean || (!live.typing && !!retried), word, tip: word,
  })));
</script>

<Line data-way={live.typing ? "now" : live.numbers ? "last" : "rest"} {waits} {beside}>
  {#snippet numbers()}
    {#if about && about.step !== "again"}<span class="step">{T.letter.round(ROUND[about.step])}</span>{/if}
  {/snippet}
</Line>
{#snippet beside()}<Bars {bars} now={live.typing || !live.numbers} slots={live.slots} goal={() => HIGH} ink={about ? inkOf(about.letter) : undefined} /><span class="sr-only" data-count>{live.count}</span>{/snippet}

<style>
  .step {
    color: var(--ink);
    font-size: calc(var(--say) * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
</style>
