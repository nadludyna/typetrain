<script lang="ts">
  // The row over the text, the same in Learn and Reinforce: what is being learnt, how full it is and, at the other end, where
  // that is in the whole. The words typed right fill it, so there is nothing to press.
  import { T } from "../core/texts.svelte";

  let { name, fill, ink, of }: { name: string; /** in % */ fill: number; /** the colour of the words that add to it */ ink: string; of: string } = $props();
</script>

<div class="row" data-standing>
  <b data-level>{name}</b><span class="percent" style:color={ink} role="progressbar" aria-label={name} aria-valuenow={fill}>{fill}%</span><span class="completed">{T.level.completed}</span><span class="of">{of}</span>
</div>

<style>
  .row {
    display: flex;
    height: calc(30px * var(--label));
    align-items: baseline;
    gap: 14px;
    color: var(--sub);
    font: 500 calc(15px * var(--label)) / calc(30px * var(--label)) var(--font-ui);
    white-space: nowrap;
  }
  b,
  .percent {
    font-size: calc(20px * var(--label));
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
  b {
    color: var(--ink);
  }
  /* the number and its word are one thing */
  .completed {
    margin-left: -7px;
  }
  .of {
    margin-left: auto;
  }
</style>
