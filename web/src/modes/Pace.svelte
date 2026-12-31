<script lang="ts">
  // The line under Reinforce's text, as wide as the text and the board: how many words the round has, and a place for each of
  // them, the one to type now lighter. A word typed is a bar there, as high as the word was fast: a blue one fills the level
  // over the text (Level.svelte), a red one had a mistake, a grey one was right but slow, and neither changes the level. The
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
  import { fillAfter, inTempo } from "./practice";
  import { LATELY, latest, type LineProps } from "./result";

  let { live, news }: LineProps = $props();

  $effect.pre(() => {
    marks.news = news;
  });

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

  const big = $derived(`${shown() ? whole(speed.current) : live.slots}`);

  // The words count from the level the round was begun at: the stats after it have them already, and come while its text is
  // still there. Stats that come late, into a round already begun, are still those from before it
  let stats = $state.raw(app.practice);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.practice;
  });
  const fill = settled(() => (stats ? fillAfter(stats, live.typing ? live.paces : []) : null), VIEW_MS);
  $effect.pre(() => {
    marks.fill = fill();
  });

  // A level just passed stays over the text until the next round is begun, and for long enough to be seen by whoever types
  // straight on
  const SEEN_MS = 2500;
  let seen = $state(false);
  $effect(() => {
    if (marks.passed === null) return;
    seen = false;
    const timer = setTimeout(() => (seen = true), SEEN_MS);
    return () => clearTimeout(timer);
  });
  $effect(() => {
    if (seen && live.typing) marks.passed = null;
  });
  $effect(() => () => {
    marks.passed = null;
  });

  // The speed at the top of the bars. A fast typist gets more room, a whole step at a time, so the bars of a round are seldom
  // measured anew
  const mean = $derived(Math.max(latest(rounds, LATELY, (r) => r.wpm), shown()?.wpm ?? 0));
  const top = $derived(TOP * STEP ** Math.max(0, Math.ceil(Math.log((mean * 1.25) / TOP) / Math.log(STEP))));
  // the bars of a round keep the tempo it was begun with, also when the stats after it have a new one
  let tempo = $state.raw(app.practice?.tempo);
  $effect.pre(() => {
    if (live.typing || !live.paces.length) tempo = stats?.tempo;
  });
  const bars = $derived(
    live.paces.map((pace) => ({
      high: pace.wpm / top,
      miss: !pace.clean,
      slow: pace.clean && !!tempo && !inTempo(pace, tempo),
      word: pace.word,
      tip: `${pace.word} ${whole(pace.wpm)} ${T.live.wpm}`,
    })),
  );
</script>

<Line
  data-pace={live.typing ? "now" : live.numbers ? "last" : "rest"}
  idle={!shown()}
>
  {#snippet numbers()}
    <span class="big" data-speed>{big}</span><span class="unit"><span class={{ off: !shown() }}>{T.live.wpm}</span><span class={{ off: shown() }}>{T.live.words}</span></span><span class="big off">{"0".repeat(Math.max(0, (mean < 100 ? 2 : 3) - big.length))}</span>
  {/snippet}
  <!-- how far the round is: the bars say it to the eye -->
  {#snippet beside()}<Bars {bars} slots={live.slots} now={live.typing || !live.numbers} /><span class="sr-only" data-count>{live.count}</span>{/snippet}
</Line>

<style>
  /* the bars after the number stay in place: the two units share one, as wide as the longer one, and the digits that the
     typist's speed has more than the number leave room after them */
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
