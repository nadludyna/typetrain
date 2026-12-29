<script lang="ts">
  // The line under a lesson's text: how much of the lesson is behind. How right it was typed is said at its end
  // (Lesson.svelte); until then the mistakes are in the text.
  import type { LineProps } from "./result";

  let { live, news }: LineProps = $props();
</script>

<div class="line" data-lesson>
  <span class="bar" class:fresh={!live.done} aria-hidden="true"><i style:scale="{live.done} 1"></i></span>
  <p class="count" aria-live="polite" data-news>{#if news}<span class="appear">{news.text}</span>{/if}</p>
  {#if !news}<span class="count" data-count>{live.count}</span>{/if}
</div>

<style>
  .line {
    display: flex;
    height: var(--line-room); /* fixed, so nothing under it ever moves */
    align-items: center;
    padding-top: var(--line-down);
    gap: 20px;
  }
  .bar {
    height: 6px;
    flex: 1;
    border-radius: 3px;
    background: var(--ghost);
    overflow: hidden;
  }
  .bar i {
    display: block;
    height: 100%;
    border-radius: inherit;
    background: var(--progress);
    transform-origin: left;
    transition: scale 260ms var(--ease);
  }
  /* a new lesson begins empty: the last one's bar does not run back */
  .fresh i {
    transition: none;
  }
  .count {
    flex: none;
    color: var(--sub);
    font-size: 16px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  /* no news: it takes no room, and stays in the page for a screen reader to hear the next one */
  .count:empty {
    margin-left: -20px;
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
