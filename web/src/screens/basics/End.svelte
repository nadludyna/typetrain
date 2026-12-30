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
  <button type="button" class="learn" aria-keyshortcuts="Enter" onclick={once(learn)}>
    <span class="shape"><Shape of="learn" /></span>
    <span class="name">{T.basics.end.go}</span>
    <span class="enter" aria-hidden="true">enter</span>
  </button>
  <div class="steps">
    {#each STEPS as step (step)}
      <button type="button" class="step" onclick={once(() => open(step))}>
        <span class="shape"><Shape of={step} /></span>
        <span class="name">{T.basics.name[step]}</span>
      </button>
    {/each}
  </div>
</div>

<style>
  .end {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    gap: 12px;
    padding: 12px 12px 16px;
  }
  button {
    position: relative;
    display: flex;
    min-width: 0;
    min-height: 0;
    flex-direction: column;
    justify-content: space-between;
    border-radius: var(--round);
    text-align: left;
  }
  .shape {
    min-height: 0;
    flex: 1;
  }
  /* the one thing to do next: the only raised key here */
  .learn {
    gap: 10px;
    padding: 18px 22px 16px;
    background: var(--key);
    box-shadow:
      inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 78%, transparent),
      0 4px 0 var(--key-side);
    transition: translate 120ms var(--ease);
  }
  .learn:hover {
    translate: 0 -2px;
    box-shadow:
      inset 0 0 0 1.5px var(--accent-line),
      0 4px 0 var(--key-side);
  }
  .learn .name {
    font-size: 24px;
    font-weight: 600;
    line-height: 30px;
  }
  .enter {
    position: absolute;
    right: 20px;
    bottom: 20px;
    padding: 4px 6px;
    border: 1px solid color-mix(in srgb, var(--accent-line) 42%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent-line) 12%, transparent);
    color: var(--accent-text);
    font: 500 12px/1 var(--font-mono);
  }
  /* the steps lie flat and step back until the pointer is on one */
  .steps {
    display: grid;
    min-height: 0;
    margin-bottom: -4px;
    grid-auto-rows: minmax(0, 1fr);
    gap: 8px;
  }
  /* the name, and its picture beside it */
  .step {
    flex-direction: row-reverse;
    align-items: center;
    padding: 6px 18px;
    background: color-mix(in srgb, var(--key) 45%, transparent);
    color: var(--sub);
    transition:
      background-color 120ms var(--ease),
      color 120ms var(--ease);
  }
  .step .shape {
    height: 100%;
    flex: 0 1 46%;
    opacity: 0.7;
    transition: opacity 120ms var(--ease);
  }
  .step:hover {
    background: var(--key);
    color: var(--ink);
  }
  .step:hover .shape {
    opacity: 1;
  }
  .step .name {
    font-size: 16px;
    font-weight: 600;
    line-height: 20px;
  }
  /* lower: the names of the steps say enough, their pictures would be specks */
  @container (max-height: 190px) {
    .step .shape {
      display: none;
    }
    .step {
      justify-content: flex-end;
    }
    .learn {
      padding: 14px 20px 12px;
    }
    .enter {
      bottom: 16px;
    }
  }
  @container (max-width: 700px) {
    .end {
      gap: 8px;
      padding: 8px 8px 12px;
    }
    .learn {
      padding-inline: 14px;
    }
    .enter {
      right: 14px;
    }
    .step {
      padding-inline: 10px;
    }
  }
  /* too low for pictures: the names alone */
  @container (max-height: 132px) or ((max-width: 520px) and (max-height: 200px)) {
    .shape {
      display: none;
    }
    .learn,
    .step {
      justify-content: flex-end;
      padding-block: 0;
    }
    .step {
      justify-content: flex-end;
    }
    .enter {
      bottom: calc(50% - 11px);
    }
    .steps {
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 6px;
    }
  }
  /* a narrow window: the steps under the way on */
  @container (max-width: 520px) and (min-height: 132.01px) {
    .end {
      grid-template-rows: minmax(0, 1fr) minmax(0, 1fr);
      grid-template-columns: minmax(0, 1fr);
      gap: 12px;
    }
  }
  @container (max-width: 520px) and (max-height: 330px) {
    .step .shape {
      display: none;
    }
    .step {
      justify-content: flex-end;
      padding-block: 0;
    }
  }
  @container (max-width: 360px) and (max-height: 132px) {
    .enter {
      display: none;
    }
    .learn .name {
      font-size: 17px;
      line-height: 22px;
    }
    .step .name {
      font-size: 14px;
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
