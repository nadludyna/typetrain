<script lang="ts" module>
  export interface Stop {
    label: string;
    /** how much of the way to the next stop is behind, 0 to 1 */
    way?: number;
    here?: boolean;
    done?: boolean;
  }
</script>

<script lang="ts">
  // A line with its stops, as a railway draws it: the word levels when a new one opens. The way already travelled is a
  // whole line, the way to go only its sleepers. A stop behind is filled, the one the train is at has the train in it, the
  // ones to come are empty.
  let { stops, label }: { stops: Stop[]; label: string } = $props();
</script>

<ol aria-label={label}>
  {#each stops as s, i (i)}
    <li class:here={s.here} class:done={s.done} class:last={i === stops.length - 1}>
      {#if i < stops.length - 1}<span class="way" aria-hidden="true"><i style:translate={s.way ? `${(s.way - 1) * 100}% 0` : "calc(-100% - 1px) 0"}></i></span>{/if}
      <span class="stop" aria-current={s.here ? "step" : undefined}><span class="dot" aria-hidden="true"></span><span class="label">{s.label}</span></span>
    </li>
  {/each}
</ol>

<style>
  ol {
    display: flex;
    width: 100%;
  }
  li {
    position: relative;
    flex: 1;
    min-width: 0; /* the stops are evenly apart, whatever their names are */
  }
  /* the line ends at the board's edge, and the last name goes back from there */
  .last {
    display: flex;
    width: 14px;
    flex: none;
    justify-content: flex-end;
  }
  .last .stop {
    min-width: 0;
    flex: none;
    align-items: flex-end;
  }
  /* A whole number of sleepers, in the middle between two stops: from one under its left end to one under its right end.
     A sleeper and the step to the next one are whole numbers of the screen's pixels, or some would be thicker */
  .way {
    --tie: round(1.98px, var(--dot)); /* as on the space bar (Cap.svelte) */
    --step: round(8px, var(--dot));
    --free: calc(100% - 14px);
    --run: calc(round(down, var(--free) - 8px - var(--tie), var(--step)) + var(--tie));
    position: absolute;
    top: 5px;
    left: round(calc(14px + (var(--free) - var(--run)) / 2), var(--dot));
    width: var(--run);
    height: 4px;
    overflow: hidden;
    background: repeating-linear-gradient(90deg, var(--sleeper) 0 var(--tie), transparent 0 var(--step));
  }
  .way i {
    position: absolute;
    inset: 0;
    border-radius: 0 2px 2px 0;
    background: var(--accent-line);
    transition: translate var(--ride, 260ms) var(--ease);
  }
  .stop {
    display: flex;
    min-width: 24px;
    flex-direction: column;
    gap: 6px;
    align-items: flex-start;
    color: var(--faint);
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
    text-transform: lowercase;
    white-space: nowrap;
  }
  .here .stop {
    color: var(--ink);
  }
  .dot {
    width: 14px;
    height: 14px;
    border: 3px solid var(--muted);
    border-radius: 50%;
    background: var(--paper);
  }
  .done .dot {
    border-color: var(--accent-line);
    background: var(--accent-line);
  }
  .here .dot {
    border-color: var(--accent-line);
    background: radial-gradient(circle, var(--accent-line) 1.6px, var(--paper) 2.2px);
  }
  /* in a narrow window only the stop the train is at has its name beside the line */
  @media (max-width: 47.94em) {
    li:not(.here) .label {
      display: none;
    }
    /* the name runs out of its stop, which would push the next one */
    .stop {
      width: 24px;
      min-height: 24px;
    }
  }
  /* a laptop at 200 % zoom: the card at the line's end has its buttons in sight */
  @media (max-width: 47.94em) and (max-height: 26.24em) {
    .stop {
      gap: 0;
    }
  }
  @media (forced-colors: active) {
    .way {
      background: none;
      border-block-end: 1px dotted CanvasText;
    }
    .way i,
    .done .dot {
      forced-color-adjust: none;
      background: CanvasText;
    }
    .here .dot {
      forced-color-adjust: none;
      border-color: Highlight;
      background: Highlight;
    }
  }
</style>
