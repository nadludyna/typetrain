<script lang="ts">
  // A row of small keys: the steps of Basics in the head row. A finished step is full, the open one has the accent
  // ring, the next one a dashed edge.
  import Cap, { type CapState } from "./Cap.svelte";

  export interface Item extends CapState {
    label: string;
    /** width, in keys */
    wide?: number;
  }
  let { items, label }: { items: Item[]; label: string } = $props();
</script>

<div class="keys" role="group" aria-label={label}>
  {#each items as i (i.label)}
    <span style:--wide={i.wide ?? 1}><Cap label={i.label} state={i} small /></span>
  {/each}
</div>

<style>
  .keys {
    display: flex;
    height: 34px;
    gap: 8px;
  }
  .keys > span {
    width: calc(56px * var(--wide) - 8px);
    flex: none;
  }
  @media (max-width: 767px) {
    .keys {
      gap: 4px;
    }
    .keys > span {
      width: calc(35px * var(--wide) - 4px);
    }
    .keys :global(.legend) {
      font-size: 12px;
    }
  }
</style>
