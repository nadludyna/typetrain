<script lang="ts">
  // The line under the text, the same in Learn and Reinforce: a large number, what stands beside it, and how far the round is.
  // It is always there, and what the round waits for comes over it.
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  interface Props extends HTMLAttributes<HTMLDivElement> {
    /** the numbers: .big and .unit, and .accuracy after them */
    numbers: Snippet;
    /** they say what the round will be, not how it goes */
    idle?: boolean;
    /** what takes the rest of the line */
    beside: Snippet;
    /** a save, or words on their way: said in the place of all that */
    waits: string;
  }
  let { numbers, idle = false, beside, waits, ...rest }: Props = $props();
</script>

<div class="line" {...rest}>
  <!-- a screen reader has the numbers when the round is over (typing/Typing.svelte) -->
  {#if waits}<p class="waits appear" aria-live="polite">{waits}</p>
  {:else}
    <div class="stats">
      <div class={["numbers", { idle }]} aria-hidden="true">{@render numbers()}</div>
      {@render beside()}
    </div>
  {/if}
</div>

<style>
  .line {
    --digits: calc(34px * var(--label));
    --down: var(--line-down);
    display: flex;
    height: var(--line-room); /* fixed, so nothing under it ever moves */
    align-items: center;
    padding-top: var(--down);
    gap: 24px;
  }
  .stats {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: baseline;
  }
  .numbers:empty {
    display: none;
  }
  .numbers {
    display: flex;
    flex: none;
    margin-right: 28px;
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
    font-size: calc(15px * var(--label));
    font-weight: 500;
  }
  .numbers :global(.accuracy) {
    min-width: 4ch;
    margin-left: 18px;
    color: var(--ink);
    font: 500 calc(20px * var(--label))/1 var(--font-mono);
    letter-spacing: -0.03em;
  }
  .numbers.idle > :global(*) {
    color: var(--sub);
  }
  .waits {
    min-width: 0;
    color: var(--sub);
    font-size: calc(15px * var(--label));
    font-weight: 500;
    line-height: calc(20px * var(--label));
    text-wrap: balance;
  }
  /* the numbers and the news need the room */
  @container (max-width: 43.75rem) {
    .numbers {
      margin-right: 18px;
    }
  }
  @media (max-height: 39.99em) and (orientation: portrait) {
    .line {
      --digits: 28px;
    }
  }
  /* where the screen scrolls in its place (app.css, scrolls) what stands below this room would be cut off */
  @media (max-width: 47.94em) and (min-height: 41em), (max-width: 47.94em) and (orientation: portrait) {
    .line {
      --down: min(var(--line-down), var(--line-room) - var(--digits));
    }
  }
</style>
