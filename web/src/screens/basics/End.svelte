<script lang="ts">
  // The end of Basics: its steps, any of them to do again, and the way on to Learn, outlined in the accent (Enter opens it).
  // The typist decides which.
  import { untrack } from "svelte";
  import { STEPS, type Step } from "../../core/basics";
  import { keys } from "../../core/route.svelte";
  import { app } from "../../core/state.svelte";
  import { T } from "../../core/texts.svelte";
  import { VIEW_MS } from "../../typing/boardState.svelte";
  import { once } from "../../ui/once";
  import Shape from "./Shape.svelte";

  let { open }: { open: (step: Step) => void } = $props();

  const learn = () => app.go("learn");

  // the last word of the steps may still be typed on: Enter means something here only after a moment
  const from = untrack(() => performance.now()) + VIEW_MS;
  keys((e) => {
    if (e.key !== "Enter" || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    e.preventDefault();
    if (e.timeStamp >= from) learn();
  });
</script>

<div class="end tray">
  {#each STEPS as step (step)}
    <button type="button" class="tile" onclick={once(() => open(step))}>
      <span class="shape"><Shape of={step} /></span>
      <span class="name">{T.basics.name[step]}</span>
    </button>
  {/each}
  <button type="button" class="tile learn" aria-keyshortcuts="Enter" onclick={once(learn)}>
    <span class="shape"><Shape of="learn" /></span>
    <span class="name">{T.toLearn.go}</span>
    <span class="enter" aria-hidden="true">enter</span>
  </button>
</div>

<style>
  .end {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr)) minmax(0, 1.45fr);
    gap: 10px;
    padding: 12px 12px 16px;
  }
  .tile {
    position: relative;
    display: flex;
    min-width: 0;
    min-height: 0;
    flex-direction: column;
    justify-content: space-between;
    gap: 8px;
    padding: 12px 16px;
    border-radius: var(--round);
    background: var(--key);
    box-shadow:
      inset 0 1px 0 var(--key-edge),
      0 4px 0 var(--key-side);
    text-align: left;
    transition: translate 120ms var(--ease);
  }
  .tile:hover {
    translate: 0 -2px;
  }
  .shape {
    min-height: 0;
    flex: 1;
  }
  .name {
    font-size: 19px;
    font-weight: 600;
    line-height: 24px;
  }
  .learn {
    box-shadow:
      inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 78%, transparent),
      0 4px 0 var(--key-side);
  }
  .learn:hover {
    box-shadow:
      inset 0 0 0 1.5px var(--accent-line),
      0 4px 0 var(--key-side);
  }
  .enter {
    position: absolute;
    top: 12px;
    right: 12px;
    padding: 4px 6px;
    border: 1px solid color-mix(in srgb, var(--accent-line) 42%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent-line) 12%, transparent);
    color: var(--accent-text);
    font: 500 12px/1 var(--font-mono);
  }
  @container (max-width: 700px) {
    .end {
      gap: 8px;
      padding: 8px 8px 12px;
    }
    .tile {
      padding: 8px 10px;
    }
    .name {
      font-size: 16px;
      line-height: 20px;
    }
  }
  /* no height for the pictures, or for Enter beside them: the names alone */
  @container (max-height: 132px) {
    .end {
      padding-block: 8px 12px;
    }
    .shape {
      display: none;
    }
    .tile {
      justify-content: center;
      padding-block: 4px;
    }
    .enter {
      top: calc(50% - 11px);
    }
  }
  @container (max-width: 700px) and (max-height: 132px) {
    .enter {
      display: none;
    }
  }
  /* a narrow window: the steps two by two, and the way on under them */
  @container (max-width: 520px) {
    .end {
      grid-template-columns: 1fr 1fr;
      grid-auto-rows: minmax(0, 1fr);
      gap: 10px 8px;
    }
    .learn {
      grid-column: 1 / -1;
    }
  }
  @container (max-width: 520px) and (max-height: 330px) {
    .shape {
      display: none;
    }
    .tile {
      justify-content: center;
      padding-block: 4px;
    }
    .enter {
      top: calc(50% - 11px);
    }
  }
  /* a button needs less height than the picture of an exercise (Scene.svelte), and must not reach the board */
  :global(.exercise:has(.end)) {
    min-height: 76px;
  }
  @media (forced-colors: active) {
    .tile {
      outline: 1px solid CanvasText;
    }
    .tile:focus-visible {
      outline-width: 3px;
    }
    .learn {
      outline: 3px solid Highlight;
    }
  }
</style>
