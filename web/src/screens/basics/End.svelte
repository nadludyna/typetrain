<script lang="ts">
  // The end of Basics: on to Learn (Enter, its key lit), or Basics once more from its first step (R). The typist decides
  // which.
  import { untrack } from "svelte";
  import { letterOf } from "../../core/keys";
  import { keys } from "../../core/route.svelte";
  import { app } from "../../core/state.svelte";
  import { T } from "../../core/texts";
  import { VIEW_MS } from "../../typing/boardState.svelte";
  import { once } from "../../ui/once";
  import Shape from "./Shape.svelte";

  let { again }: { again: () => void } = $props();

  const learn = () => app.go("learn");

  // the last round may still be typed on: a key means something here only after a moment
  const from = untrack(() => performance.now()) + VIEW_MS;
  keys((e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    const go = e.key === "Enter" ? learn : letterOf(e).toLowerCase() === "r" ? again : undefined;
    if (!go) return;
    e.preventDefault();
    if (e.timeStamp >= from) go();
  });
</script>

<div class="end tray">
  <button type="button" class="learn" aria-keyshortcuts="Enter" onclick={once(learn)}>
    <span class="shape"><Shape of="learn" /></span>
    <span class="name">{T.basics.end.go}</span>
    <span class="key go-key" aria-hidden="true">enter</span>
  </button>
  <button type="button" class="again" aria-keyshortcuts="R" onclick={once(again)}>
    <span class="shape"><Shape of="basics" /></span>
    <span class="name">{T.basics.end.again}</span>
    <span class="key go-key" aria-hidden="true">R</span>
  </button>
</div>

<style>
  .end {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
    padding: 12px 12px 16px;
  }
  /* both lie flat, one fill for what can be chosen */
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
      background-color 120ms var(--ease),
      color 120ms var(--ease);
  }
  button:hover {
    background: var(--key);
  }
  .shape {
    min-height: 0;
    flex: 1;
  }
  .name {
    font-size: calc(24px * var(--label));
    font-weight: 600;
    line-height: calc(30px * var(--label));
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
  .again {
    color: var(--sub);
  }
  .again .key {
    background: var(--ghost);
    box-shadow: 0 3px 0 var(--key-side);
    color: var(--ink);
  }
  .again .shape {
    opacity: 0.7;
    transition: opacity 120ms var(--ease);
  }
  .again:hover {
    color: var(--ink);
  }
  .again:hover .shape {
    opacity: 1;
  }
  /* lower: less room around the pictures, which stay */
  @container (max-height: 190px) {
    button {
      padding: 14px 20px 12px;
    }
    .key {
      bottom: 16px;
    }
  }
  @container (max-width: 700px) {
    .end {
      gap: 8px;
      padding: 8px 8px 12px;
    }
    button {
      padding-inline: 14px;
    }
    .key {
      right: 14px;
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
  @container (max-width: 520px) and (min-height: 132.01px) {
    .end {
      grid-template-rows: repeat(2, minmax(0, 1fr));
      grid-template-columns: minmax(0, 1fr);
    }
  }
  /* the narrowest: the name leaves room for the key beside it */
  @container (max-width: 360px) {
    .name {
      font-size: 20px;
    }
  }
  @container (max-width: 360px) and (max-height: 132px) {
    .key {
      display: none;
    }
    .name {
      font-size: 17px;
      line-height: 22px;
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
    .learn {
      outline: 3px solid Highlight;
    }
  }
</style>
