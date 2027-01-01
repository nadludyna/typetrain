<script lang="ts">
  // The line under Reinforce's text, as wide as the text and the board: how many words the round has, and a place for each of
  // them, the one to type now lighter. A word typed is a bar there, as high as the word was fast: a blue one fills the level
  // over the text (Level.svelte), a red one had a mistake, and is blue while it came back and was right; the result has it red again. The
  // speed takes the place of the number of words once there is one, and the line stays until the next round is begun.
  import { untrack } from "svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { settled, VIEW_MS } from "../core/calm.svelte";
  import Bars from "./Bars.svelte";
  import Line from "./Line.svelte";
  import { whole } from "./look";
  import { marks } from "./marks.svelte";
  import { fillAfter } from "./practice";
  import type { LineProps } from "./result";

  let { live, waits }: LineProps = $props();

  const FROM = 3; // words from which on a round's speed says something
  const TOP = 50; // the speed at the top of the bars, wpm
  const STEP = 1.2;
  const DIGITS = 3; // of the speed: it has room for them from the start

  const rounds = $derived(app.practice?.history.rounds ?? []);
  // the numbers follow the words, and change twice a second at most
  const shown = settled(() => (live.typing && live.paces.length < FROM ? null : live.numbers), VIEW_MS);
  const big = $derived(`${shown() ? whole(shown()?.wpm ?? 0) : live.slots}`);

  // The words count from the level the round was begun at: the stats after it have them already, and come while its text is
  // still there. Stats that come late, into a round already begun, are still those from before it
  let stats = $state.raw(app.practice);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.practice;
  });
  const fill = settled(() => (stats ? fillAfter(stats.standing, live.typing ? live.paces : []) : null), VIEW_MS);
  $effect.pre(() => {
    marks.fill = fill();
  });

  // The speed at the top of the bars, from the mean of the last rounds: one round says little. A fast typist gets more room, a whole step at a time, so the bars of a round are seldom
  // measured anew
  const mean = $derived(Math.max(rounds.reduce((sum, r) => sum + r.wpm / rounds.length, 0), shown()?.wpm ?? 0));
  const wanted = $derived(TOP * STEP ** Math.max(0, Math.ceil(Math.log((mean * 1.25) / TOP) / Math.log(STEP))));
  // within a round it only grows: a speed that goes up and down would move every bar with it
  let top = $state(TOP);
  $effect.pre(() => {
    const to = wanted;
    const fresh = !live.paces.length;
    untrack(() => {
      if (fresh || to > top) top = to;
    });
  });
  const bars = $derived(
    live.paces.map((pace) => ({
      high: pace.wpm / top,
      miss: !pace.clean || (!live.typing && !!pace.retried),
      word: pace.word,
      tip: `${pace.word} ${whole(pace.wpm)} ${T.live.wpm}`,
    })),
  );
</script>

<Line
  data-pace={live.typing ? "now" : live.numbers ? "last" : "rest"}
  idle={!shown()}
  {waits}
>
  {#snippet numbers()}
    <span class="big" data-speed>{big}</span><span class="unit"><span class={{ off: !shown() }}>{T.live.wpm}</span><span class={{ off: shown() }}>{T.live.words}</span></span><span class="big off">{"0".repeat(Math.max(0, DIGITS - big.length))}</span>
  {/snippet}
  <!-- how far the round is: the bars say it to the eye -->
  {#snippet beside()}<Bars {bars} slots={live.slots} now={live.typing || !live.numbers} /><span class="sr-only" data-count>{live.count}</span>{/snippet}
</Line>

<style>
  /* the bars after the number stay in place: the two units share one, as wide as the longer one, and the digits that
     the number does not have leave room after them */
  .unit {
    display: inline-grid;
  }
  .unit > span {
    grid-area: 1 / 1;
  }
  .off {
    visibility: hidden;
  }
</style>
