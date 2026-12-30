<script lang="ts">
  // The line under Reinforce's text: the speed and the accuracy of the round, and a bar for each word typed, as high as the
  // word was fast. A word at the speed goal has the colour of the goal, one with a mistake is red. After the round the line stays, with what the round changed beside it,
  // until the next one is begun. With no round there, the numbers are the newest day's, and the bars give way to the speed
  // day by day. Before the first round of all it is there too, with nothing in it yet: a low place for every word.
  import { quintOut } from "svelte/easing";
  import { Tween } from "svelte/motion";
  import { ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import { tip } from "../ui/tip";
  import Days from "./Days.svelte";
  import { daysOf } from "./days";
  import { whole } from "./look";
  import { speedGoal } from "./practice";
  import { LATELY, latest, type LineProps } from "./result";

  let { live, news }: LineProps = $props();

  const FROM = 3; // words from which on a round's speed says something
  const OVER = 1.25; // the top of the bars, in goals
  const STEP = 1.2;
  const USUAL = 40; // the speed the bars are measured by before there is a goal
  const LEAST = 0.14; // the slowest word has a bar too
  const RUN_MS = 420;

  const days = $derived(daysOf(app.practice?.history.rounds ?? []));
  const rest = $derived(!live.typing && !live.numbers);
  const charted = $derived(rest && days.length > 1); // one day is no line
  // the numbers follow the words, and change twice a second at most
  const numbers = settled(() => (rest ? (days.at(-1) ?? null) : live.typing && live.paces.length < FROM ? null : live.numbers), VIEW_MS);
  const speed = new Tween(0);
  const accuracy = new Tween(100);
  let opened = false;
  $effect.pre(() => {
    const to = numbers() ?? { wpm: 0, accuracy: 100 };
    const run = { duration: opened ? ms(RUN_MS) : 0, easing: quintOut };
    opened = true;
    void speed.set(to.wpm, run);
    void accuracy.set(to.accuracy, run);
  });

  // The speed at the top of the bars. A typist much faster than the goal gets more room, a whole step at a time, so the bars
  // of a round are seldom measured anew
  const top = $derived.by(() => {
    const mark = speedGoal() ?? USUAL;
    const mean = Math.max(latest(app.practice?.history.rounds ?? [], LATELY, (r) => r.wpm), numbers()?.wpm ?? 0);
    const steps = Math.max(0, Math.ceil(Math.log(mean / mark) / Math.log(STEP)));
    return OVER * mark * STEP ** steps;
  });
  const goal = $derived(speedGoal());
  const heightOf = (wpm: number) => Math.min(1, Math.max(LEAST, wpm / top));
</script>

<div class="line" data-pace={live.typing ? "now" : live.numbers ? "last" : "rest"}>
  <!-- a screen reader has the numbers when the round is over (typing/Typing.svelte) -->
  <div class={["stats", { rest: charted }]}>
    <div class={["numbers", { idle: !numbers() }]} aria-hidden="true">
      <span class="speed" data-speed>{whole(speed.current)}</span><span class="unit">{T.live.wpm}</span>
      <span class="accuracy" data-accuracy>{whole(accuracy.current)}%</span>
    </div>
    {#if charted}
      <div class="past appear"><Days {days} /></div>
    {:else}
      <div class="bars" style:--n={live.slots} aria-hidden="true">
        {#each live.paces as pace, i (i)}
          <span class={["slot", { slip: !pace.clean, quick: goal && pace.clean && pace.wpm >= goal }]} data-word={pace.word} {@attach tip(() => [pace.word, whole(pace.wpm), T.live.wpm].filter(Boolean).join(" "))}
            ><i style:--high={heightOf(pace.wpm)}></i></span
          >
        {/each}
        {#each { length: live.slots - live.paces.length } as _, i (i)}<span class="slot empty"></span>{/each}
      </div>
    {/if}
  </div>
  {#if live.best && !news?.waits}<span class="best appear">{T.result.best}</span>{/if}
  {#if (live.typing || !charted && !live.numbers) && !news}<span class="count" data-count>{live.count}</span>{/if}
  <p class={["news", { good: news?.good }]} aria-live="polite" data-news>{#if news}{#key news.text}<span class="appear">{news.text}</span>{/key}{/if}</p>
</div>

<style>
  .line {
    --digits: 34px;
    --down: var(--line-down);
    display: flex;
    height: var(--line-room); /* fixed, so nothing under it ever moves */
    align-items: center;
    padding-top: var(--down);
    gap: 24px;
  }
  .stats {
    display: flex;
    flex: none;
    align-items: baseline;
  }
  .rest {
    flex: 1;
    min-width: 0;
  }
  /* wide enough for a speed of three digits, so the bars stay in place */
  .numbers {
    display: flex;
    flex: none;
    min-width: 208px;
    align-items: baseline;
  }
  .numbers > * {
    transition: color 260ms var(--ease);
  }
  /* no speed to show yet */
  .numbers.idle > * {
    color: var(--off);
  }
  .speed {
    color: var(--accent-line);
    font: 500 var(--digits) / 1 var(--font-mono);
    letter-spacing: -0.04em;
  }
  .unit {
    margin-left: 7px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
  }
  .accuracy {
    min-width: 4ch;
    margin-left: 18px;
    color: var(--ink);
    font: 500 20px/1 var(--font-mono);
    letter-spacing: -0.03em;
  }
  /* on the line the numbers stand on, and as high as they are. As wide as all the words of the round, so what stands after
     the bars does not move */
  .bars {
    --pitch: min(10px, 300px / var(--n));
    display: flex;
    flex: none;
    width: calc(var(--n) * var(--pitch));
    height: calc(var(--digits) * 0.74);
  }
  .past {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: baseline;
    gap: 12px;
  }
  /* as wide as its share, so the pointer finds one of them everywhere along the bars */
  .slot {
    --air: min(2px, var(--pitch) / 6);
    position: relative;
    flex: 0 0 var(--pitch);
    overflow: hidden;
  }
  .slot i {
    position: absolute;
    inset: 0 var(--air);
    border-radius: min(3px, var(--pitch) / 4) min(3px, var(--pitch) / 4) 0 0;
    background: var(--accent-line);
    translate: 0 calc((1 - var(--high)) * 100%);
    transition: translate 380ms var(--ease);
    animation: grow 380ms var(--ease) backwards;
  }
  @keyframes grow {
    from {
      translate: 0 100%;
    }
  }
  /* at the speed goal, as the word in the text */
  .quick i {
    background: var(--speed);
  }
  .slip i {
    background: var(--bad);
  }
  /* the place of a word still to come */
  .empty::after {
    content: "";
    position: absolute;
    inset: auto var(--air) 0;
    height: 3px;
    border-radius: 1px;
    background: var(--ghost);
  }
  .best {
    color: var(--accent-text);
    font-size: 15px;
    font-weight: 600;
  }
  .news {
    min-width: 0;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
    text-wrap: balance;
  }
  .news:empty {
    margin-left: -24px;
  }
  .count {
    margin-left: auto;
    color: var(--sub);
    font-size: 16px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .good {
    color: var(--accent-text);
  }
  /* the numbers and the news need the room */
  @container (max-width: 43.75rem) {
    .bars {
      display: none;
    }
    .numbers {
      min-width: 0;
    }
    .past {
      margin-left: 18px;
    }
  }
  @media (max-height: 39.99em) {
    .line {
      --digits: 28px;
    }
  }
  /* where the screen scrolls in its place (app.css, scrolls) what stands below this room would be cut off */
  @media (max-width: 47.94em), (max-height: 39.99em) {
    .line {
      --down: min(var(--line-down), var(--line-room) - var(--digits));
    }
  }
  @media (forced-colors: active) {
    .slot i {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .slip i {
      background: none;
      border: 1px solid CanvasText;
    }
    .empty::after {
      forced-color-adjust: none;
      background: GrayText;
    }
  }
</style>
