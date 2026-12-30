<script lang="ts">
  // The line under the text, the same in Learn and Reinforce: a large number, what stands beside it, and how far the round is.
  // It is always there, and what the last round changed comes into it.
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";
  import type { News } from "./result";

  interface Props extends HTMLAttributes<HTMLDivElement> {
    /** the numbers: .big and .unit, and .accuracy after them */
    numbers: Snippet;
    /** they are not of the round being typed */
    idle: boolean;
    beside?: Snippet;
    /** what stands beside the numbers takes the whole line */
    wide?: boolean;
    best?: string;
    count: string;
    /** what the round on the screen is about: it stays from its first word to its last */
    aim?: Snippet;
    news: News | null;
  }
  let { numbers, idle, beside, wide = false, best = "", count, aim, news, ...rest }: Props = $props();
</script>

<div class="line" {...rest}>
  <!-- a screen reader has the numbers when the round is over (typing/Typing.svelte) -->
  <div class={["stats", { wide }]}>
    <div class={["numbers", { idle }]} aria-hidden="true">{@render numbers()}</div>
    {@render beside?.()}
  </div>
  {#if aim}
    <p class="aim" data-aim>{@render aim()}</p>
    {#if count && !news?.waits}{@render far()}{/if}
  {/if}
  {#if best}<span class="best appear">{best}</span>{/if}
  <p class={["news", { good: news?.good }]} aria-live="polite" data-news>{#if news}{#key news.text}<span class="appear">{news.text}</span>{/key}{/if}</p>
  {#if count && !aim && !news}{@render far()}{/if}
</div>

{#snippet far()}<span class="count" data-count>{count}</span>{/snippet}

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
  .wide {
    flex: 1;
    min-width: 0;
  }
  /* wide enough for a speed of three digits, so what stands beside it stays in place */
  .numbers {
    display: flex;
    flex: none;
    min-width: 208px;
    align-items: baseline;
  }
  .numbers > :global(*) {
    transition: color 260ms var(--ease);
  }
  .numbers :global(.big) {
    color: var(--accent-line);
    font: 500 var(--digits) / 1 var(--font-mono);
    letter-spacing: -0.04em;
  }
  .numbers :global(.unit) {
    margin-left: 7px;
    color: var(--sub);
    font-size: 15px;
    font-weight: 500;
  }
  .numbers :global(.accuracy) {
    min-width: 4ch;
    margin-left: 18px;
    color: var(--ink);
    font: 500 20px/1 var(--font-mono);
    letter-spacing: -0.03em;
  }
  .numbers.idle > :global(*) {
    color: var(--off);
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
  .aim {
    color: var(--ink);
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
  }
  /* beside what the round is about, what became of the last one is no footnote */
  .aim ~ .news {
    color: var(--ink);
  }
  .aim :global(b) {
    font-weight: 700;
  }
  .count {
    margin-left: auto;
    color: var(--sub);
    font-size: 16px;
    font-weight: 500;
    font-variant-numeric: tabular-nums;
  }
  /* said of what the round is about, so it stands beside it; the news come after it and never move it */
  .aim ~ .count {
    flex: none;
    margin-left: 0;
    font-size: 15px;
  }
  .good {
    color: var(--accent-text);
  }
  /* the numbers and the news need the room */
  @container (max-width: 43.75rem) {
    .stats {
      gap: 16px;
    }
    .numbers {
      min-width: 0;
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
</style>
