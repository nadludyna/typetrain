<script lang="ts">
  // The line under Learn's text: a place for each word of the round. A word typed right fills its place, in the colour of
  // the letter's finger, and a step of the letter over the text (Path.svelte); the result marks first-attempt misses in red. Before them, the current stage.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Bars from "./Bars.svelte";
  import Line from "./Line.svelte";
  import { fillAfter, inkOf } from "./learn";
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

  const HIGH = 0.5; // nothing here is about speed: all of them are as high
  const bars = $derived(live.paces.map(({ word, clean, retried }) => ({
    high: HIGH, miss: !clean || (!live.typing && !!retried), word, tip: word,
  })));
</script>

<Line data-way={live.typing ? "now" : live.numbers ? "last" : "rest"} {waits} {beside}>
  {#snippet numbers()}
    {#if about && about.step !== "again"}<span class="step"><span class={{ off: about.step !== "new" }}>{app.hints && app.keyboard.learn ? T.letter.newTitle : T.aim.guided}</span><span class={{ off: about.step !== "memory" }}>{T.live.memory}</span><span class={{ off: about.step !== "check" }}>{T.live.check}</span></span>{/if}
    {#if about?.review}<span class="target">{T.result.extra} <b>{about.review.target.toUpperCase()}</b></span>{/if}
  {/snippet}
</Line>
{#snippet beside()}<Bars {bars} now={live.typing || !live.numbers} slots={live.slots} goal={() => HIGH} ink={about ? inkOf(about.letter) : undefined} /><span class="sr-only" data-count>{live.count}</span>{/snippet}

<style>
  /* the two share one place, as wide as the longer one, so the bars after it begin at one line in every round */
  .target {
    margin-left: 1.25em;
    font-size: calc(15px * var(--label));
    white-space: nowrap;
    color: var(--sub);
  }
  .target b { color: var(--ink); }
  @container (max-width: 39rem) { .target {display: none;} }
  .step {
    display: inline-grid;
    color: var(--sub);
    font-size: calc(15px * var(--label));
    font-weight: 500;
    white-space: nowrap;
  }
  .step > span {
    grid-area: 1 / 1;
  }
  .off {
    visibility: hidden;
  }
</style>
