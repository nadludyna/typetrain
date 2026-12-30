<script lang="ts">
  // The end of Basics: the way on to Learn, outlined in the accent (Enter opens it), and all the steps once more. The
  // typist decides which.
  import { untrack } from "svelte";
  import { keys } from "../../core/route.svelte";
  import { app } from "../../core/state.svelte";
  import { T } from "../../core/texts.svelte";
  import { VIEW_MS } from "../../typing/boardState.svelte";
  import { once } from "../../ui/once";

  let { again }: { again: () => void } = $props();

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
  <button type="button" class="tile" onclick={once(again)}>
    <span class="name">{T.basics.end.again}</span>
    <span class="what">{T.what.basics}</span>
  </button>
  <button type="button" class="tile learn" aria-keyshortcuts="Enter" onclick={once(learn)}>
    <span class="name">{T.toLearn.go}</span>
    <span class="what">{T.what.learn}</span>
    <span class="enter" aria-hidden="true">enter</span>
  </button>
</div>

<style>
  .end {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 280px));
    grid-template-rows: minmax(0, 76px);
    align-content: center;
    justify-content: center;
    gap: 14px;
    padding: 8px 12px 12px;
  }
  .tile {
    position: relative;
    display: flex;
    min-width: 0;
    flex-direction: column;
    justify-content: center;
    padding: 4px 18px;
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
  .name {
    font-size: 19px;
    font-weight: 600;
    line-height: 24px;
  }
  .what {
    color: var(--key-num);
    font-size: 14px;
    font-weight: 500;
    line-height: 19px;
  }
  /* the way on: the same keycap as the other one, singled out by an accent outline */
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
    top: 10px;
    right: 12px;
    display: inline-flex;
    height: 22px;
    align-items: center;
    padding-inline: 6px;
    border: 1px solid color-mix(in srgb, var(--accent-line) 42%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent-line) 12%, transparent);
    color: var(--accent-text);
    font: 500 12px/1 var(--font-mono);
  }
  /* little room: the names alone */
  @container (max-width: 560px) {
    .end {
      gap: 10px;
    }
    .tile {
      padding-inline: 12px;
    }
    .name {
      font-size: 17px;
      line-height: 22px;
    }
    .enter {
      display: none;
    }
  }
  @container (max-height: 84px) {
    .what {
      display: none;
    }
    .enter {
      top: calc(50% - 11px);
    }
  }
  @media (forced-colors: active) {
    .tile {
      outline: 1px solid CanvasText;
    }
    .tile:focus-visible {
      outline-width: 3px;
    }
    .learn {
      forced-color-adjust: none;
      background: Highlight;
      box-shadow: none;
      color: HighlightText;
    }
    .learn :is(.what, .enter) {
      color: HighlightText;
    }
  }
</style>
