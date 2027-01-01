<script lang="ts">
  // The line under the text, the same in Learn and Reinforce: first why the round has these words, then, where there is
  // something to count, how it goes (children). Its end is Result.svelte. What the round waits for comes over it.
  import type { Snippet } from "svelte";
  import type { HTMLAttributes } from "svelte/elements";

  interface Props extends HTMLAttributes<HTMLDivElement> {
    why: string;
    children?: Snippet;
    /** a save, or words on their way: said in the place of all that */
    waits: string;
  }
  let { why, children, waits, ...rest }: Props = $props();
</script>

<div class="line" {...rest}>
  {#if waits}<p class="appear" aria-live="polite">{waits}</p>
  {:else}
    {#if why}<p data-why>{why}</p>{/if}
    {@render children?.()}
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
  }
  p {
    min-width: 0;
    color: var(--ink);
    font-size: calc(18px * var(--label));
    font-weight: 500;
    line-height: calc(24px * var(--label));
  }
</style>
