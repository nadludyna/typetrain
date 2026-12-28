<script lang="ts">
  // A setting whose values go from less to more, as a row of bars that get higher: they are filled up to the value in use,
  // and the one worth going for next has a dashed edge. A click on a bar, or a drag over them, picks its value.
  import { tip } from "../ui/tip";
  import type { Setting } from "./roundSettings";

  let { setting, pick }: { setting: Setting; pick: (to: number) => void } = $props();

  const { choices, at } = $derived(setting);
  const now = $derived(choices[at]);
  let bars = $state<HTMLElement>();

  /** under is the bar at a place of the pointer, the first or the last one beside them. */
  function under(x: number) {
    const { left = 0, width = 1 } = bars?.getBoundingClientRect() ?? {};
    return Math.min(choices.length - 1, Math.max(0, Math.floor(((x - left) / width) * choices.length)));
  }
  function down(e: PointerEvent) {
    if (e.button) return;
    e.preventDefault(); // the focus stays where it is: the arrow keys are the row's
    bars?.setPointerCapture(e.pointerId);
    pick(under(e.clientX));
  }
  function drag(e: PointerEvent) {
    if (bars?.hasPointerCapture(e.pointerId)) pick(under(e.clientX));
  }
</script>

<div bind:this={bars} class="bars" role="slider" tabindex="0" data-control aria-label={setting.title} aria-valuemin={1} aria-valuemax={choices.length} aria-valuenow={at + 1} aria-valuetext={now?.name} aria-describedby="{setting.id}-now" onpointerdown={down} onpointermove={drag}>
  {#each choices as choice, i (i)}
    <span class="place" use:tip={`${choice.name}. ${choice.tip}`}
      ><span class="bar" class:full={i <= at} class:now={i === at} class:ahead={choice.ahead !== undefined} style:height="{34 + (66 * (i + 1)) / choices.length}%"
        >{#if choice.ahead}<i style:height="{choice.ahead * 100}%"></i>{/if}</span
      ></span
    >
  {/each}
</div>
<span id="{setting.id}-now" hidden>{now?.tip}</span>

<style>
  .bars {
    display: flex;
    height: 38px;
    border-radius: 6px;
    cursor: pointer;
    touch-action: none;
  }
  .place {
    display: flex;
    flex: 1;
    align-items: flex-end;
    padding: 0 1.5px;
  }
  .bar {
    position: relative;
    flex: 1;
    border-radius: 4px;
    background: var(--ghost);
    overflow: hidden;
    transition: background-color 120ms var(--ease);
  }
  .full {
    background: color-mix(in srgb, var(--say) 60%, var(--tray));
  }
  .now {
    background: var(--say);
  }
  .place:hover > .bar:not(.now) {
    background: color-mix(in srgb, var(--say) 45%, var(--ghost));
  }
  .ahead {
    border: 1.5px dashed var(--say);
    background: none;
  }
  .ahead i {
    position: absolute;
    inset: auto 0 0;
    background: color-mix(in srgb, var(--say) 45%, transparent);
  }
  /* forced colours drop every fill, which is all that a bar is */
  @media (forced-colors: active) {
    .bar {
      border: 1px solid;
    }
    .ahead {
      border-style: dashed;
    }
    .full {
      forced-color-adjust: none;
      background: Highlight;
    }
  }
</style>
