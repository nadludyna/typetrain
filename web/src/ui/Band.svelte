<script lang="ts">
  // What stands in the text's place when numbers do (a round's result, the stats), on the text's own lines: in the row
  // over the text the names of things, on the text's first line the mode's own measure, large, beside its line; the
  // lesser measures at the text's foot.
  import type { Snippet } from "svelte";

  let { name, main, others, said, chart }: { name: Snippet; main: Snippet; others: Snippet; said: Snippet; chart?: Snippet } = $props();
</script>

<div class="band">
  <span class="enter h-[30px] content-center self-start text-[15px] font-medium whitespace-nowrap text-sub lowercase">{@render name()}</span>
  <div class="enter said flex min-h-[30px] items-center justify-between gap-x-6 gap-y-1 self-start text-[15px] font-medium whitespace-nowrap text-sub max-md:flex-wrap">{@render said()}</div>
  <div class="enter numbers flex min-h-0 flex-col justify-between" data-numbers>
    {@render main()}
    <div class="flex gap-9 short:gap-6">{@render others()}</div>
  </div>
  {#if chart}<div class="enter flex min-h-0 min-w-0 flex-col [animation-delay:60ms]">{@render chart()}</div>{/if}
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
  /* the number's head on the head of the text's letters */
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
