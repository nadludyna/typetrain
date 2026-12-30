<script lang="ts">
  // The row over Reinforce's text: on the left the level and how many of the most common words it has, on the right how full
  // it is, as a letter of Learn is on the way to 100 %. The words typed fill it (practice.ts, internal/levels), so there is
  // nothing to press. What the round waits for, or what the last one changed, takes the place of the words. Once the level
  // is passed: that, and its place among all of them.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { marks } from "./marks.svelte";

  let { passed }: { fresh: string | null; /** the card of the next level stands under the row */ passed: boolean } = $props();

  const news = $derived(marks.news);
  const at = $derived(app.practice?.standing);
  const words = $derived(at && app.practice?.wordLevels[at.level - 1]);
  const fill = $derived(marks.fill ?? at?.fill ?? 0);
</script>

{#if at && passed}
  <div class="over" data-standing>
    <h2 class="headline">{T.level.done(at.level - 1)}</h2>
    <div class="way all" aria-hidden="true">
      {#each app.practice?.wordLevels ?? [] as _, i (i)}<i class={{ done: i + 1 < at.level }}></i>{/each}<span>{at.level - 1} / {app.practice?.wordLevels.length}</span>
    </div>
  </div>
{:else if at}
  <div class="row" data-standing>
    <p class="here"><b data-level>{T.level.at(at.level)}</b>{#if words && !news}<span class="words">{T.level.words(words)}</span>{/if}<span class={["news", { good: news?.good }]} aria-live="polite" data-news>{#if news}{#key news.text}<span class="appear">{news.text}</span>{/key}{/if}</span></p>
    <div class="way" role="progressbar" aria-label={T.level.at(at.level)} aria-valuenow={fill}>
      <i class="fill" style:--fill="{fill}%"></i><span class="percent">{fill}%</span>
    </div>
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
    justify-content: space-between;
    height: 30px;
    gap: 24px;
    color: var(--sub);
    font: 500 15px/20px var(--font-ui);
    white-space: nowrap;
  }
  .over {
    justify-content: space-between;
    gap: 24px;
    color: var(--sub);
    font: 500 15px/20px var(--font-ui);
    white-space: nowrap;
  }
  h2 {
    color: var(--ink);
  }
  .here {
    align-items: baseline;
    gap: 14px;
  }
  b {
    color: var(--ink);
    font-size: 20px;
    font-weight: 600;
  }
  .news {
    color: var(--ink);
  }
  .good {
    color: var(--good-round);
  }
  .way {
    gap: 6px;
  }
  .way span {
    margin-left: 8px;
  }
  .way .percent {
    min-width: 4ch;
    color: var(--ink);
    font-variant-numeric: tabular-nums;
    text-align: right;
  }
  i {
    position: relative;
    width: 18px;
    height: 6px;
    border-radius: 3px;
    background: var(--ghost);
    overflow: hidden;
  }
  .fill {
    width: 200px;
  }
  /* it fills from its left end */
  i::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: var(--good-round);
    translate: -101% 0;
    transition: translate 600ms var(--ease);
  }
  .done::after {
    translate: 0 0;
  }
  .fill::after {
    translate: calc(var(--fill) - 100%) 0;
  }
  @media (max-width: 47.94em) {
    .words {
      display: none;
    }
    i {
      width: 10px;
    }
    .fill {
      width: 120px;
    }
  }
  @media (max-width: 39.94em) {
    /* what the last round came to needs the room of the way */
    .news {
      white-space: normal;
    }
    .row:has(.news:not(:empty)) .way {
      display: none;
    }
  }
  @media (max-width: 24.99em) {
    .row {
      gap: 12px;
    }
    .here {
      align-items: center;
      gap: 10px;
    }
    .news {
      font-size: 13px;
      line-height: 15px;
    }
    .fill {
      width: 56px;
    }
    .all {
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
