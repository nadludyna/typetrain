<script lang="ts">
  // The line under Reinforce's text: the speed and the accuracy of the round. After the round the line stays, with what the
  // round changed beside it, until the next one is begun. With no round there, the numbers are the newest day's, with the
  // speed day by day beside them. How fast each word was is said by the word itself: at the speed goal it has its colour.
  import { quintOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Days from "./Days.svelte";
  import { daysOf } from "./days";
  import Line from "./Line.svelte";
  import { whole } from "./look";
  import type { LineProps } from "./result";

  let { live, news }: LineProps = $props();

  const FROM = 3; // words from which on a round's speed says something
  const RUN_MS = 420;

  const days = $derived(daysOf(app.practice?.history.rounds ?? []));
  const rest = $derived(!live.typing && !live.numbers);
  const charted = $derived(rest && days.length > 1); // one day is no line
  // the numbers follow the words, and change twice a second at most
  const shown = settled(() => (rest ? (days.at(-1) ?? null) : live.typing && live.words < FROM ? null : live.numbers), VIEW_MS);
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
    <span class="big" data-speed>{shown() ? whole(speed.current) : "–"}</span><span class="unit">{T.live.wpm}</span>
    <span class="accuracy" data-accuracy>{shown() ? `${whole(accuracy.current)}%` : ""}</span>
  {/snippet}
  {#snippet beside()}
    {#if charted}<div class="past appear"><Days {days} /></div>{/if}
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
