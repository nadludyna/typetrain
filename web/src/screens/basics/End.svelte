<script lang="ts">
  // The end of a lap of Basics: the pace of every lap as a bar, with a line at the pace that is enough for words, and the two
  // ways on. Each keeps its place; the lit one, which Enter opens, is another lap under the line and Learn over it.
  import { untrack } from "svelte";
  import { READY, ready } from "../../core/basics";
  import { letterOf } from "../../core/keys";
  import { keys } from "../../core/route.svelte";
  import { app } from "../../core/state.svelte";
  import { T } from "../../core/texts";
  import { VIEW_MS } from "../../core/calm.svelte";
  import { once } from "../../ui/once";
  import Shape from "./Shape.svelte";

  let { laps, again }: { /** the pace of each, the last one last */ laps: readonly number[]; again: () => void } = $props();

  const MOST = 12; // bars
  const bars = $derived(laps.slice(-MOST));
  const top = $derived(Math.max(...bars, READY * 1.25));
  const ways = $derived([
    { key: "R", name: T.basics.end.again, shape: "basics", lit: !ready(laps), go: again },
    { key: "L", name: T.basics.end.go, shape: "learn", lit: ready(laps), go: () => app.next("learn") },
  ] as const);

  // the last round may still be typed on: a key means something here only after a moment
  const from = untrack(() => performance.now()) + VIEW_MS;
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const to = ways.find(({ key, lit }) => (e.key === "Enter" ? lit : key === letterOf(e).toUpperCase()));
    if (!to) return;
    e.preventDefault();
    if (e.timeStamp >= from) to.go();
  });
</script>

<div class="end tray">
  <div class="laps" role="img" aria-label="{T.basics.end.laps}: {bars.join(', ')}">
    <span class="line" style:bottom="{(100 * READY) / top}%"><span>{READY}</span></span>
    {#each bars as pace, i (i)}
      <i class={{ enough: pace >= READY, last: i === bars.length - 1 }} style:height="{(100 * pace) / top}%"></i>
    {/each}
  </div>
  {#each ways as { key, name, shape, lit, go } (key)}
    <button type="button" class={lit ? "lit" : "quiet"} aria-keyshortcuts={lit ? "Enter" : key} onclick={once(go)}>
      <span class="shape"><Shape of={shape} /></span>
      <span class="name">{name}</span>
      <span class="key go-key" aria-hidden="true">{lit ? "enter" : key}</span>
    </button>
  {/each}
</div>

<style>
  .end {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 0.74fr) repeat(2, minmax(0, 1fr));
    gap: 12px;
    padding: 12px 12px 16px;
  }
  .laps {
    position: relative;
    display: flex;
    min-width: 0;
    min-height: 0;
    align-items: flex-end;
    gap: 6px;
    margin: 12px 28px 12px 44px;
  }
  .laps i {
    max-width: 26px;
    flex: 1;
    border-radius: 5px 5px 2px 2px;
    background: var(--ghost);
  }
  .laps .last {
    background: var(--faint);
    transform-origin: bottom;
    animation: rise 260ms var(--ease) backwards;
  }
  .laps .enough {
    background: color-mix(in oklab, var(--good-round) 55%, var(--tray));
  }
  .laps .enough.last {
    background: var(--good-round);
  }
  @keyframes rise {
    from {
      scale: 1 0;
    }
  }
  /* the pace for words */
  .line {
    position: absolute;
    inset-inline: 0;
    border-top: 2px dashed var(--faint);
  }
  .line span {
    position: absolute;
    right: calc(100% + 10px);
    color: var(--sub);
    font-size: calc(var(--note) * var(--label));
    font-weight: 600;
    line-height: 1;
    translate: 0 calc(-50% - 1px);
  }
  /* the two ways on lie flat, one fill for what can be chosen */
  button {
    position: relative;
    display: flex;
    min-width: 0;
    min-height: 0;
    flex-direction: column;
    justify-content: space-between;
    gap: 10px;
    padding: 18px 22px 16px;
    border-radius: var(--round);
    background: color-mix(in srgb, var(--key) 45%, transparent);
    text-align: left;
    transition:
      background-color 90ms var(--ease),
      color 90ms var(--ease);
  }
  button:hover {
    background: var(--key);
  }
  /* the one that Enter opens */
  .lit {
    background: var(--key);
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 45%, transparent);
  }
  .shape {
    min-height: 0;
    flex: 1;
  }
  /* clear of the key beside it, in two lines if need be */
  .name {
    padding-right: calc(50px + 14px * var(--label));
    font-size: calc(var(--say) * min(var(--label), 1.1)); /* the key beside it grows too */
    font-weight: 600;
    line-height: calc(26px * var(--label));
    text-wrap: balance;
  }
  .key {
    position: absolute;
    right: 20px;
    bottom: 20px;
  }
  button:hover .key {
    translate: 0 -2px;
  }
  /* quieter than the way on, until the pointer is on it: the lit key says what comes next */
  .quiet {
    color: var(--sub);
  }
  .quiet .key {
    background: var(--ghost);
    box-shadow: 0 3px 0 var(--key-side);
    color: var(--ink);
  }
  .quiet .shape {
    opacity: 0.7;
    transition: opacity 90ms var(--ease);
  }
  .quiet:hover {
    color: var(--ink);
  }
  .quiet:hover .shape {
    opacity: 1;
  }
  /* lower: less room around the pictures, which stay */
  @container (max-height: 190px) {
    button {
      padding: 14px 20px 12px;
    }
    .name {
      font-size: calc(var(--say) * min(var(--label), 1.1));
      line-height: 26px;
    }
    .key {
      bottom: 16px;
    }
  }
  @container (max-width: 700px) {
    .end {
      gap: 8px;
      padding: 8px 8px 12px;
      grid-template-columns: minmax(0, 0.38fr) repeat(2, minmax(0, 1fr));
    }
    button {
      padding-inline: 14px;
    }
    .name {
      font-size: var(--say);
      line-height: 22px;
    }
    .laps {
      margin-inline: 40px 8px;
    }
    .key {
      right: 12px;
    }
  }
  /* too low for pictures: the names alone */
  @container (max-height: 132px) or ((max-width: 520px) and (max-height: 200px)) {
    .shape {
      display: none;
    }
    button {
      justify-content: center;
      padding-block: 0;
    }
    .key {
      bottom: calc(50% - 15px);
    }
  }
  /* a narrow window: one under the other */
  @container (max-width: 520px) {
    .laps {
      display: none;
    }
    .end {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }
  @container (max-width: 520px) and (min-height: 132.01px) {
    .end {
      grid-template-rows: repeat(2, minmax(0, 1fr));
      grid-template-columns: minmax(0, 1fr);
    }
  }
  /* the narrowest: the name leaves room for the key beside it */
  @container (max-width: 360px) {
    .name {
      font-size: var(--say);
    }
  }
  @container (max-width: 360px) and (max-height: 132px) {
    .key {
      display: none;
    }
    .name {
      padding-right: 0;
    }
  }
  /* buttons need less height than the picture of an exercise (Scene.svelte), and must not reach the board */
  :global(.exercise:has(.end)) {
    min-height: 76px;
  }
  @media (forced-colors: active) {
    button {
      outline: 1px solid CanvasText;
    }
    button:focus-visible {
      outline-width: 3px;
    }
    .lit {
      outline: 3px solid Highlight;
    }
  }
</style>
