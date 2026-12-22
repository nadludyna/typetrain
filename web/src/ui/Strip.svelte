<script lang="ts">
  // A row of small keys: the steps of Basics in the head row. A finished step is full, the open one is pressed in, in the
  // accent, as a setting in use is.
  import Cap, { type CapState } from "./Cap.svelte";

  export interface Item extends CapState {
    label: string;
  }
  let { items, label }: { items: Item[]; label: string } = $props();
</script>

<div class="keys" role="group" aria-label={label}>
  {#each items as i (i.label)}
    <span><Cap label={i.label} state={i} small /></span>
  {/each}
</div>

<style>
  .keys {
    display: flex;
    height: 34px;
    gap: 8px;
  }
  .keys > span {
    width: 48px;
    flex: none;
  }
  @media (max-width: 47.94em) {
    .keys {
      gap: 4px;
    }
    .keys > span {
      width: 40px;
    }
    .keys :global(.legend) {
      font-size: 12px;
    }
  }
</style>
