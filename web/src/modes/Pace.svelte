<script lang="ts">
  // The line under Reinforce's text, as wide as the text and the board: the speed and the accuracy of the round, and a bar
  // for each word typed, as high as the word was fast, red with a mistake. After the round the line stays until the next one
  // is begun. With no round there, the numbers are the last round's. An accuracy that did not pass is red, and one that did
  // fills a step over the text (Level.svelte).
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
  import { LATELY, latest, type LineProps } from "./result";

  let { live, news }: LineProps = $props();

  $effect.pre(() => {
    marks.news = news ?? (live.best ? { text: T.result.best, good: true } : null);
  });

  const FROM = 3; // words from which on a round's speed says something
  const TOP = 50; // the speed at the top of the bars, wpm
  const STEP = 1.2;
  const RUN_MS = 420;

  const rounds = $derived(app.practice?.history.rounds ?? []);
  const rest = $derived(!live.typing && !live.numbers);
  // the numbers follow the words, and change twice a second at most
  const shown = settled(() => (rest ? (rounds[0] ?? null) : live.typing && live.paces.length < FROM ? null : live.numbers), VIEW_MS);
  const speed = new Tween(0);
  const accuracy = new Tween(100);
  let opened = false;
  $effect.pre(() => {
    const to = shown() ?? { wpm: 0, accuracy: 100 };
    const run = { duration: opened ? ms(RUN_MS) : 0, easing: quintOut };
    opened = true;
    void speed.set(to.wpm, run);
    void accuracy.set(to.accuracy, run);
  });

  // the last round was not accurate enough for its level
  const short = $derived(
    !live.typing && !!live.numbers && whole(live.numbers.accuracy) < (app.practice?.standing.passAccuracy ?? 0),
  );

  // The speed at the top of the bars. A fast typist gets more room, a whole step at a time, so the bars of a round are seldom
  // measured anew
  const top = $derived.by(() => {
    const mean = Math.max(latest(rounds, LATELY, (r) => r.wpm), shown()?.wpm ?? 0);
    return TOP * STEP ** Math.max(0, Math.ceil(Math.log((mean * 1.25) / TOP) / Math.log(STEP)));
  });
  const bars = $derived(
    live.paces.map(({ word, wpm, clean }) => ({ high: wpm / top, miss: !clean, word, tip: `${word} ${whole(wpm)} ${T.live.wpm}` })),
  );
</script>

<Line
  data-pace={live.typing ? "now" : live.numbers ? "last" : "rest"}
  idle={!shown() || rest}
>
  {#snippet numbers()}
    <span class="big" data-speed>{shown() ? whole(speed.current) : "–"}</span><span class="unit">{T.live.wpm}</span>
    <span class={["accuracy", { short }]} data-accuracy>{shown() ? `${whole(accuracy.current)}%` : ""}</span>
  {/snippet}
  <!-- how far the round is: the bars say it to the eye -->
  {#snippet beside()}<Bars {bars} slots={live.slots} /><span class="sr-only" data-count>{live.count}</span>{/snippet}
</Line>

<style>
  .accuracy.short {
    color: var(--bad);
  }
</style>
