<script lang="ts">
  // The layout of numbers above the board (a result, the stats): names in the head row; under them the main measure,
  // on the text's first line, with the smaller ones below it, and the chart to the right.
  import type { Snippet } from "svelte";

  let { name, main, others, said, chart }: { name: Snippet; main: Snippet; others: Snippet; said: Snippet; chart?: Snippet } = $props();
</script>

<div class="band">
  <span class="h-[30px] content-center self-start text-[15px] font-medium whitespace-nowrap text-sub lowercase">{@render name()}</span>
  <div class="said flex min-h-[30px] items-center justify-between gap-x-6 gap-y-1 self-start text-[15px] font-medium whitespace-nowrap text-sub max-md:flex-wrap">{@render said()}</div>
  <div class="numbers flex min-h-0 flex-col justify-between" data-numbers>
    {@render main()}
    <div class="flex gap-9 short:gap-6">{@render others()}</div>
  </div>
  {#if chart}<div class="flex min-h-0 min-w-0 flex-col">{@render chart()}</div>{/if}
</div>

<style>
  .band {
    display: grid;
    flex: none;
    width: 100%;
    height: var(--text-room);
    grid-template: var(--head-room) minmax(0, 1fr) / auto minmax(0, 1fr);
    column-gap: 56px;
  }
  /* the top of the number is level with the top of the text's letters */
  .numbers {
    padding-top: 11px;
  }
  @media (max-width: 767px) {
    .band {
      display: flex;
      height: auto;
      flex-direction: column;
      gap: 12px;
    }
    .said {
      order: 1;
    }
    .band > :global(:last-child) {
      order: 2;
    }
    .numbers {
      gap: 20px;
    }
  }
</style>
