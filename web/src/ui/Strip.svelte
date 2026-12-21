<script lang="ts">
  // The row of keys over the letters, where a real board has its numbers: the steps in Basics. Each is a key as the
  // letters are: full once behind you, ringed in the accent where you are, its edge dashed where it opens next.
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
    width: calc(68px * var(--wide) - 8px);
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
