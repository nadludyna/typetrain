<script lang="ts">
  // The line under Learn's text: how many presses in a row were right. The line runs up to the streak from which each right
  // press counts twice for its letter, and a miss takes it back to nothing. In a check, which opens the next letter, the
  // lives left. After the round, how right it was typed, or why the check was lost.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import Lives from "../ui/Lives.svelte";
  import { checkOf, marksAfter, missesOf } from "./learn";
  import { whole } from "./look";
  import { marks } from "./marks.svelte";
  import type { LineProps } from "./result";

  let { live, news }: LineProps = $props();

  // The round's presses count from the numbers it was begun with: the stats after it have them already, and come while its
  // text is still there. Stats that come late, into a round already begun, are still those from before it
  let stats = $state.raw(app.learn);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.learn;
  });
  // twice a second at most, however fast the keys are
  const now = settled(() => (stats ? marksAfter(stats, live.typing ? live.samples() : []) : { marks: {}, streak: 0 }), VIEW_MS);
  $effect.pre(() => {
    marks.now = now().marks;
  });
  const check = $derived(checkOf(stats, app.learnPick));
  const lives = $derived(check ? Math.max(0, check.lives - (live.typing ? missesOf(live.samples()) : 0)) : 0);
  const full = $derived(stats?.streak ?? 1);
  const doubled = $derived(now().streak >= full);
</script>

<div class="line" data-streak>
  {#if check}
  <span>{T.check.name}</span>
  <Lives left={lives} of={check.lives} />
  {:else}
  <span>{T.streak.name}</span>
  <span class="count">{now().streak}</span>
  <span class="bar"><i style:translate="{(Math.min(1, now().streak / full) - 1) * 100}% 0"></i></span>
  <span class={["twice", { on: doubled }]} aria-label={T.streak.twice}>×2</span>
  {/if}
  <p class="end" aria-live="polite" data-news>{#if news}<span class="appear">{news.text}</span>{/if}</p>
  {#if !news && live.numbers && !live.typing}<span class="end" data-accuracy>{T.result.accuracy} {whole(live.numbers.accuracy)}%</span>{/if}
</div>

<style>
  .line {
    display: flex;
    height: var(--line-room); /* fixed, so nothing under it ever moves */
    align-items: center;
    padding-top: var(--line-down);
    gap: 10px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  .count {
    min-width: 3ch;
    color: var(--ink);
    font-size: 17px;
    font-weight: 600;
  }
  .bar {
    height: 6px;
    flex: 0 1 260px;
    border-radius: 3px;
    background: var(--ghost);
    overflow: hidden;
  }
  .bar i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--ink);
    transition: translate 260ms var(--ease);
  }
  .twice {
    padding: 3px 8px;
    border-radius: 7px;
    color: var(--faint);
    font-weight: 600;
    transition:
      background-color 180ms var(--ease),
      color 180ms var(--ease);
  }
  .twice.on {
    background: var(--ink);
    color: var(--paper);
  }
  .end {
    margin-left: auto;
    text-align: right;
  }
  /* no news: it takes no room, and stays in the page for a screen reader to hear the next one */
  .end:empty {
    margin-left: -10px;
  }
  .end:empty + .end {
    margin-left: auto;
  }
  @media (max-width: 47.94em), (max-height: 39.99em) {
    .line {
      padding-top: min(var(--line-down), var(--line-room) - 28px);
    }
  }
  @media (forced-colors: active) {
    .bar {
      outline: 1px solid GrayText;
    }
    .bar i,
    .twice.on {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
</style>
