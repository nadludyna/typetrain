<script lang="ts">
  // The rounds have passed a level: the way on to the next one, outlined in the accent, with the first of its new words as
  // they will stand in the text, and all the levels beside it, those passed in colour. That the level is passed is said in
  // the row over it (Level.svelte). A letter does not start the round here, as after a new letter: no one letter is new.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { practiceCaps } from "../typing/caps";
  import { cardKeys } from "./cardKeys";

  let { done }: { done: () => void } = $props();

  let card = $state<HTMLElement>();
  const level = $derived(app.practice?.standing.level ?? 1);
  const caps = practiceCaps();
  board(Layer.card, () => ({ caps, plain: true }));
  // svelte-ignore state_referenced_locally
  cardKeys(() => [{ keys: ["Enter", "Escape"], go: done }], () => card);
</script>

<div bind:this={card} class="card tray" role="status">
  <button type="button" class="next" aria-keyshortcuts="Enter" onclick={done}>
    <span class="words"><span class="sr-only">{T.level.new}:</span>{#each app.practice?.newWords ?? [] as word (word)}{" "}<span>{word}</span>{/each}</span>
    <span class="name">{T.level.at(level)}</span>
    <span class="enter" aria-hidden="true">enter</span>
  </button>
  <ol class="levels" aria-hidden="true">
    {#each app.practice?.wordLevels ?? [] as _, i (i)}<li class={{ passed: i + 1 < level, at: i + 1 === level }}>{i + 1}</li>{/each}
  </ol>
</div>

<style>
  .card {
    display: grid;
    width: 100%;
    height: 100%;
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr);
    gap: 12px;
    padding: 12px 12px 16px;
    container-type: size;
  }
  /* the one thing to do next, as at the end of Basics: the only raised key here */
  .next {
    position: relative;
    display: flex;
    min-height: 0;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
    padding: 18px 22px 16px;
    border-radius: var(--round);
    background: var(--key);
    box-shadow:
      inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 78%, transparent),
      0 4px 0 var(--key-side);
    text-align: left;
    transition: translate 120ms var(--ease);
  }
  .next:hover {
    translate: 0 -2px;
  }
  /* whole lines only: the words of a line with no room are not seen */
  .words {
    max-height: 102px;
    overflow: hidden;
    color: var(--sub);
    font: 500 22px/34px var(--font-mono);
    word-spacing: 0.15em;
  }
  .name {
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
  .levels {
    display: grid;
    min-height: 0;
    margin-bottom: -4px;
    grid-template-columns: repeat(5, 1fr);
    grid-auto-rows: minmax(0, 1fr);
    gap: 8px;
  }
  li {
    display: grid;
    place-items: center;
    border-radius: var(--round);
    background: color-mix(in srgb, var(--key) 45%, transparent);
    color: var(--off);
    font-size: 20px;
    font-weight: 600;
  }
  .passed {
    background: color-mix(in srgb, var(--good-round) 30%, var(--tray, var(--paper)));
    color: var(--good-round);
  }
  .at {
    box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 78%, transparent);
    color: var(--ink);
  }
  @container (max-height: 190px) {
    .next {
      padding: 12px 18px;
    }
    .words {
      max-height: 34px;
      font-size: 19px;
    }
    .words span:nth-child(n + 6) {
      display: none;
    }
    .enter {
      right: 16px;
      bottom: 14px;
    }
  }
  @container (max-height: 124px) {
    .next {
      justify-content: center;
      padding-block: 0;
    }
    .words {
      display: none;
    }
    .enter {
      bottom: calc(50% - 11px);
    }
  }
  @container (max-width: 520px) {
    .levels {
      gap: 4px;
    }
    li {
      font-size: 14px;
    }
    .name {
      font-size: 18px;
    }
    .enter {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .next,
    .at {
      outline: 2px solid Highlight;
    }
    .passed {
      text-decoration: underline;
    }
  }
</style>
