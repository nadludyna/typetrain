<script lang="ts">
  // The line under Reinforce's text: the speed and the accuracy of the round, and a bar for each word typed, as high as the
  // word was fast. A word at the speed goal has the colour of the goal, one with a mistake is red. After the
  // round the line stays, with what the round changed beside it, until the next one is begun. With no round there, the numbers are the newest day's, and the bars give way to the speed
  // day by day. Before the first round of all it is there too, with nothing in it yet: a low place for every word.
  import { quintOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Bars from "./Bars.svelte";
  import Days from "./Days.svelte";
  import { daysOf } from "./days";
  import Line from "./Line.svelte";
  import { whole } from "./look";
  import { speedGoal } from "./practice";
  import { LATELY, latest, type LineProps } from "./result";

  let { live, news }: LineProps = $props();

  const FROM = 3; // words from which on a round's speed says something
  const OVER = 1.25; // the top of the bars, in goals
  const STEP = 1.2;
  const USUAL = 40; // the speed the bars are measured by before there is a goal
  const RUN_MS = 420;

  const days = $derived(daysOf(app.practice?.history.rounds ?? []));
  const rest = $derived(!live.typing && !live.numbers);
  const charted = $derived(rest && days.length > 1); // one day is no line
  // the numbers follow the words, and change twice a second at most
  const shown = settled(() => (rest ? (days.at(-1) ?? null) : live.typing && live.paces.length < FROM ? null : live.numbers), VIEW_MS);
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

  // The speed at the top of the bars. A typist much faster than the goal gets more room, a whole step at a time, so the bars
  // of a round are seldom measured anew
  const top = $derived.by(() => {
    const mark = speedGoal() ?? USUAL;
    const mean = Math.max(latest(app.practice?.history.rounds ?? [], LATELY, (r) => r.wpm), shown()?.wpm ?? 0);
    const steps = Math.max(0, Math.ceil(Math.log(mean / mark) / Math.log(STEP)));
    return OVER * mark * STEP ** steps;
  });
  const goal = $derived(speedGoal());
  const bars = $derived(
    live.paces.map(({ word, wpm, clean }) => ({
      high: wpm / top,
      lit: goal && clean && wpm >= goal ? "var(--speed)" : "",
      miss: !clean,
      word,
      tip: [word, whole(wpm), T.live.wpm].filter(Boolean).join(" "),
    })),
  );
</script>

<Line
  data-pace={live.typing ? "now" : live.numbers ? "last" : "rest"}
  idle={!shown()}
  wide={charted}
  best={live.best && !news?.waits ? T.result.best : ""}
  count={live.typing || (!charted && !live.numbers) ? live.count : ""}
  {news}
>
  {#snippet numbers()}
    <span class="big" data-speed>{whole(speed.current)}</span><span class="unit">{T.live.wpm}</span>
    <span class="accuracy" data-accuracy>{whole(accuracy.current)}%</span>
  {/snippet}
  {#snippet beside()}
    {#if charted}<div class="past appear"><Days {days} /></div>{:else}<Bars {bars} slots={live.slots} />{/if}
  {/snippet}
</Line>

<style>
  .past {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: baseline;
    gap: 12px;
  }
  @container (max-width: 43.75rem) {
    .past {
      margin-left: 18px;
    }
  }
</style>
