<script lang="ts">
  // The row over Reinforce's text: the level, and the way to the next one. On the left the level, how many of the most
  // common words it has and the accuracy it takes. On the right a step for every round the next level takes, and that level's name at their end: a
  // step fills when a round passes. What the round waits for, or what the last one changed, takes the place of the words. The rounds move it (internal/levels), so there is nothing to press.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { marks } from "./marks.svelte";

  let { passed }: { fresh: string | null; /** the card of the next level stands under the row */ passed: boolean } = $props();

  const news = $derived(marks.news);
  const at = $derived(app.practice?.standing);
  const words = $derived(at && app.practice?.wordLevels[at.level - 1]);
  const last = $derived(at?.level === app.practice?.wordLevels.length);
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
    <p class="here"><b data-level>{T.level.at(at.level)}</b>{#if words && !news}<span class="words">{T.level.words(words, at.passAccuracy)}</span>{/if}<span class={["news", { good: news?.good }]} aria-live="polite" data-news>{#if news}{#key news.text}<span class="appear">{news.text}</span>{/key}{/if}</span></p>
    {#if !last}
      <div class="way" role="img" aria-label={T.level.way(at.passes, at.passesUp, at.level + 1)}>
        {#each { length: at.passesUp } as _, i (i)}<i class={{ done: i < at.passes }}></i>{/each}<span>{T.level.at(at.level + 1)}</span>
      </div>
    {/if}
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
  i {
    position: relative;
    width: 32px;
    height: 6px;
    border-radius: 3px;
    background: var(--ghost);
    overflow: hidden;
  }
  .all i {
    width: 18px;
  }
  /* the step fills from its left end */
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
  @media (max-width: 47.94em) {
    .words {
      display: none;
    }
    i {
      width: 18px;
    }
    .all i {
      width: 10px;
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
    i {
      width: 9px;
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
