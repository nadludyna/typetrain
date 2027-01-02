<script lang="ts">
  // One day, beside the pointer: its date and its numbers. It stands over the place it is of, and near an edge as far inside as
  // it needs, and glides from one day to the next.
  import type { Day } from "../../core/api-types";
  import { noon } from "../../core/days";
  import { whole } from "../../modes/look";
  import { dated, T } from "../../core/texts";

  const { day, x, y, width, under = false }: { day: Day; /** px in a place `width` wide */ x: number; y: number; width: number; /** under that place, not over it */ under?: boolean } = $props();

  const minutes = $derived(Math.max(1, Math.round(day.minutes)));
</script>

{#snippet number(n: number | string, unit: string)}
  <span><b>{n}</b> {unit}</span>
{/snippet}

<div class="card floating appear" role="status" style:translate="calc({x}px - {(100 * x) / (width || 1)}%) calc({y}px - {under ? 0 : 100}%)">
  <b class="when">{dated(noon(day.date))}</b>
  <p>
    {@render number(whole(day.wpm), T.live.wpm)}
    {@render number(`${whole(day.accuracy)}%`, T.result.accuracy)}
    {@render number(minutes, T.progress.minutes)}
  </p>
</div>

<style>
  .card {
    position: absolute;
    z-index: 2;
    top: 0;
    left: 0;
    padding: 12px 16px;
    color: var(--sub);
    pointer-events: none;
    transition: translate 130ms var(--ease);
    white-space: nowrap;
  }
  p {
    display: flex;
    gap: 14px;
  }
  /* the narrowest window: one under the other */
  @container (max-width: 420px) {
    p {
      flex-direction: column;
      gap: 0;
    }
  }
  b {
    color: var(--ink);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }
</style>
