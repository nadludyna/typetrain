<script lang="ts">
  // The line under Learn's text: the accuracy of each letter still to be mastered, on its way to 100 %. Every press of the
  // letter moves it: a right one up, a miss down. At the end of the line stands how far the round is, and after it how
  // right it was typed.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { settled, VIEW_MS } from "../typing/boardState.svelte";
  import { accuracyAfter, inWork } from "./learn";
  import { whole } from "./look";
  import type { LineProps } from "./result";

  let { live, news }: LineProps = $props();

  const MOST = 6; // as many as Learn begins with, and as the line has room for

  // The round's presses count from the numbers it was begun with: the stats after it have them already, and come while its
  // text is still there. Stats that come late, into a round already begun, are still those from before it
  let stats = $state.raw(app.learn);
  $effect.pre(() => {
    if (!live.typing || !stats) stats = app.learn;
  });
  const letters = $derived(stats ? inWork(stats, app.learnPick, MOST) : []);
  // twice a second at most, however fast the keys are
  const now = settled(() => (stats ? accuracyAfter(stats, live.typing ? live.samples() : []) : {}), VIEW_MS);
</script>

<div class="line" data-marks>
  {#each letters as { char } (char)}
    {const level = $derived(now()[char] ?? 0)}
    <div
      class={["mark hue", { whole: level === 100 }]}
      style:--c={app.layout?.fingers[fingerOf(char)]?.color}
      role="meter"
      aria-label={char.toUpperCase()}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={level}
      aria-valuetext="{level}%"
    >
      <b class="letter">{char}</b>
      <span class="bar"><i style:width="{level}%"></i></span>
      <span class="level">{level}%</span>
    </div>
  {/each}
  <p class="end" aria-live="polite" data-news>{#if news}<span class="appear">{news.text}</span>{/if}</p>
  {#if !news}
    {#if live.numbers && !live.typing}<span class="end" data-accuracy>{T.result.accuracy} {whole(live.numbers.accuracy)}%</span>
    {:else}<span class="end" data-count>{live.count}</span>{/if}
  {/if}
</div>

<style>
  .line {
    display: flex;
    height: var(--line-room); /* fixed, so nothing under it ever moves */
    align-items: center;
    padding-top: var(--line-down);
    gap: 22px;
  }
  .mark {
    display: flex;
    min-width: 0;
    flex: 1;
    align-items: center;
    gap: 8px;
  }
  /* several share the line: the letter and its number over its bar */
  .line:has(.mark ~ .mark) .mark {
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 7px 0;
  }
  .mark ~ .mark .bar,
  .mark:has(~ .mark) .bar {
    order: 1;
    flex: 0 0 100%;
  }
  .letter {
    min-width: 11px;
    color: var(--ink);
    font: 600 17px/1 var(--font-ui);
    text-align: center;
    text-transform: uppercase;
  }
  .bar {
    height: 6px;
    min-width: 0;
    flex: 1;
    border-radius: 3px;
    background: var(--ghost);
  }
  .bar i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--lit-face);
    transition: width 260ms var(--ease);
  }
  :global(:root[data-theme="light"]) .bar i {
    background: var(--tint);
  }
  .level {
    min-width: 4ch;
    color: var(--sub);
    font: 500 14px/1 var(--font-mono);
    letter-spacing: -0.03em;
    text-align: right;
  }
  .whole .level {
    color: var(--lit-face);
  }
  :global(:root[data-theme="light"]) .whole .level {
    color: var(--tint);
  }
  .end {
    min-width: 100px; /* the same for a count and for what comes after it, so the bars keep their size */
    flex: none;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  .end[data-count],
  .end[data-accuracy] {
    margin-left: auto;
  }
  /* no news: it takes no room, and stays in the page for a screen reader to hear the next one */
  .end:empty {
    min-width: 0;
    margin-left: -22px;
  }
  @container (max-width: 47rem) {
    .line {
      gap: 14px;
    }
    .end:empty {
      margin-left: -14px;
    }
    .end {
      min-width: 0;
    }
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
    .bar i {
      forced-color-adjust: none;
      background: Highlight;
    }
  }
</style>
