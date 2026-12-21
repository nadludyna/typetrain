<script lang="ts">
  // The row of keys over the letters, where a real board has its numbers: the word levels in Practice, the steps in
  // Basics. Each is a key as the letters are: full once behind you, on the accent's plate where you are, ringed where
  // it opens next. As wide as the board's own keys, so the two stand on one grid.
  import Cap, { type CapState } from "./Cap.svelte";
  import type { Snippet } from "svelte";

  export interface Item extends CapState {
    label: string;
    /** wide: how many keys wide */
    wide?: number;
  }
  let { items, label, quiet = false, aside }: { items: Item[]; label: string; quiet?: boolean; aside?: Snippet } = $props();
</script>

<div class="strip calm {quiet ? 'away' : ''}">
  <div class="keys" role="group" aria-label={label}>
    {#each items as i (i.label)}
      <span style:--wide={i.wide ?? 1}><Cap label={i.label} state={i} small /></span>
    {/each}
  </div>
  {#if aside}<div class="absolute inset-y-0 right-0 flex items-center">{@render aside()}</div>{/if}
</div>

<style>
  .strip {
    position: relative;
    width: 100%;
    height: 36px;
  }
  .keys {
    display: flex;
    height: 100%;
    gap: 8px;
  }
  .keys > span {
    /* the board's key: 10.75 of them and the gaps between make the column */
    width: calc((100% + 8px) / 10.75 * var(--wide) - 8px);
    flex: none;
  }
  @media (max-width: 767px) {
    .keys {
      gap: 4px;
    }
    .keys > span {
      width: calc((100% + 4px) / 10 * var(--wide) - 4px);
    }
    .strip :global(.legend) {
      font-size: 11px;
    }
  }
</style>
