<script lang="ts">
  // The line under Reinforce's text, as wide as the text and the board: how many words the round has, and a place for each of
  // them, the one to type now lighter. A word typed is a bar there, as high as the word was fast: a blue one fills the level
  // over the text (Level.svelte), a red one had a mistake and is blue once it came back and was right. The
  // speed takes the place of the number of words once there is one, and the line stays until the next round is begun.
  import { quintOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Bars from "./Bars.svelte";
  import Line from "./Line.svelte";
  import { whole } from "./look";
  import { marks } from "./marks.svelte";
  import { fillAfter } from "./practice";
  import { LATELY, latest, type LineProps } from "./result";

  let { live, waits }: LineProps = $props();

  const FROM = 3; // words from which on a round's speed says something
  const TOP = 50; // the speed at the top of the bars, wpm
  const STEP = 1.2;
  const RUN_MS = 420;

  const rounds = $derived(app.practice?.history.rounds ?? []);
  // the numbers follow the words, and change twice a second at most
  const shown = settled(() => (live.typing && live.paces.length < FROM ? null : live.numbers), VIEW_MS);
  const speed = new Tween(0);
  let opened = false;
  $effect.pre(() => {
    const to = shown() ?? { wpm: 0 };
    const run = { duration: opened ? ms(RUN_MS) : 0, easing: quintOut };
    opened = true;
    void speed.set(to.wpm, run);
  });

  const big = $derived(shown() ? `${whole(speed.current)}` : "00");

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

  // The speed at the top of the bars. A fast typist gets more room, a whole step at a time, so the bars of a round are seldom
  // measured anew
  const mean = $derived(Math.max(latest(rounds, LATELY, (r) => r.wpm), shown()?.wpm ?? 0));
  const top = $derived(TOP * STEP ** Math.max(0, Math.ceil(Math.log((mean * 1.25) / TOP) / Math.log(STEP))));
  const bars = $derived(
    live.paces.map((pace) => ({
      high: pace.wpm / top,
      miss: !pace.clean,
      word: pace.word,
      tip: `${pace.word} ${whole(pace.wpm)} ${T.live.wpm}`,
    })),
  );
</script>

<Line data-pace={live.typing ? "now" : live.numbers ? "last" : "rest"} {waits} why={live.typing ? "" : marks.hard.length ? T.result.pairs(marks.hard) : `${live.slots} ${T.live.words}`}>
  <span class="sr-only" data-count>{live.count}</span>
  {#if live.typing}
    <div class="stats">
      <div class="numbers" aria-hidden="true">
        <span class={["big", { off: !shown() }]} data-speed>{big}</span><span class="unit">{T.live.wpm}</span><span class="big off">{"0".repeat(Math.max(0, (mean < 100 ? 2 : 3) - big.length))}</span>
      </div>
      <!-- how far the round is: the bars say it to the eye -->
      <Bars {bars} slots={live.slots} now />
    </div>
  {/if}
</Line>

<style>
  .stats {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: baseline;
  }
  .numbers {
    display: flex;
    flex: none;
    margin-right: 28px;
    align-items: baseline;
  }
  .big {
    color: var(--ink);
    font: 500 var(--digits) / 1 var(--font-mono);
    letter-spacing: -0.04em;
  }
  .unit {
    margin-left: 7px;
    color: var(--sub);
    font-size: calc(15px * var(--label));
    font-weight: 500;
  }
  /* the digits that the typist's speed has more than the number leave room after them, so the bars stay in place */
  .off {
    visibility: hidden;
  }
</style>
