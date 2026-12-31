<script lang="ts">
  // The row over Reinforce's text: the level, how full it is, as a letter of Learn is on the way to 100 %, and how many of
  // the most common words it has. The words typed fill it (practice.ts, internal/levels), so there is nothing to press: the
  // percent has the blue of the bars that add to it. What the round waits for, or what the last one changed, takes the place
  // of the words. After the round that passed a level: that, and how far it is among all of them, until the next round is
  // under way (Pace.svelte). The rounds go on under it, with no card between them.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { marks } from "./marks.svelte";

  const news = $derived(marks.news);
  const { finished: _ }: { finished: boolean } = $props();

  const passed = $derived(marks.passed);
  const at = $derived(app.practice?.standing);
  const words = $derived(at && app.practice?.wordLevels[at.level - 1]);
  const fill = $derived(marks.fill ?? at?.fill ?? 0);
</script>

<p class="sr-only" aria-live="polite">{passed ? T.level.done(passed) : ""}</p>
{#if passed}
  <div class="over appear" data-standing>
    <h2>{T.level.done(passed)}</h2>
    <div class="way" aria-hidden="true">
      {#each app.practice?.wordLevels ?? [] as _, i (i)}<i class={{ done: i < passed, last: i === passed - 1 }}></i>{/each}<span>{passed} / {app.practice?.wordLevels.length}</span>
    </div>
  </div>
{:else if at}
  <div class="row" data-standing>
    <p class="here"><b data-level>{T.level.at(at.level)}</b><span class="percent" role="progressbar" aria-label={T.level.at(at.level)} aria-valuenow={fill}>{fill}%</span>{#if words && !news}<span class="words">{T.level.words(words)}</span>{/if}<span class={["news", { good: news?.good }]} aria-live="polite" data-news>{#if news}{#key news.text}<span class="appear">{news.text}</span>{/key}{/if}</span></p>
  </div>
{/if}

<style>
  .row,
  .over,
  .here,
  .way {
    display: flex;
    align-items: center;
  }
  .row {
    height: calc(30px * var(--label));
    color: var(--sub);
    font: 500 calc(15px * var(--label))/calc(20px * var(--label)) var(--font-ui);
    white-space: nowrap;
  }
  /* on the line of the level it was, larger */
  .over {
    height: calc(30px * var(--label));
    gap: 32px;
    color: var(--sub);
    font: 500 calc(15px * var(--label))/calc(20px * var(--label)) var(--font-ui);
    white-space: nowrap;
  }
  h2 {
    color: var(--ink);
    font-size: 30px;
    font-weight: 600;
    letter-spacing: -0.015em;
  }
  .here {
    align-items: baseline;
    gap: 14px;
  }
  b {
    color: var(--ink);
    font-size: calc(20px * var(--label));
    font-weight: 600;
  }
  .news {
    color: var(--ink);
  }
  .good {
    color: var(--good-round);
  }
  /* as wide as the text and the board leave it, so the new part of it is seen without reading */
  .way {
    flex: 1;
    gap: 6px;
  }
  .way span {
    margin-left: 8px;
  }
  /* as wide with one digit as with two, so the words after it stay in place */
  .percent {
    min-width: 3.1ch;
    color: var(--good-round);
    font-size: calc(20px * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  i {
    position: relative;
    flex: 1;
    height: 6px;
    border-radius: 3px;
    background: var(--ghost);
    overflow: hidden;
  }
  .done::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--good-round);
  }
  /* the one just passed fills from its left end */
  .last::after {
    animation: fill 900ms 200ms var(--ease) backwards;
  }
  @keyframes fill {
    from {
      translate: -101% 0;
    }
  }
  @media (max-width: 47.94em) and (min-height: 41em), (max-width: 47.94em) and (orientation: portrait) {
    .words {
      display: none;
    }
    .over {
      gap: 20px;
    }
    h2 {
      font-size: 24px;
    }
    .way {
      gap: 4px;
    }
  }
  @media (max-width: 39.94em) and (orientation: portrait) {
    .news {
      white-space: normal;
    }
  }
  @media (max-width: 24.99em) and (orientation: portrait) {
    .here {
      align-items: center;
      gap: 10px;
    }
    .news {
      font-size: 13px;
      line-height: 15px;
    }
    .way {
      display: none;
    }
  }
  @media (forced-colors: active) {
    i {
      outline: 1px solid CanvasText;
    }
    i::after {
      forced-color-adjust: none;
      background: CanvasText;
    }
  }
</style>
