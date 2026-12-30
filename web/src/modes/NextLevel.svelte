<script lang="ts">
  // The rounds have passed a level: the next one, outlined in the accent as the way on, with what it has, as the
  // row over its rounds will say, and what makes it harder: how many rarer words, and a few of them from all over them. That the level before is
  // passed is said in the row over it (Level.svelte). A letter does not start the round here, as after a new letter: no one
  // letter is new.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { practiceCaps } from "../typing/caps";
  import { cardKeys } from "./cardKeys";

  let { done }: { done: () => void } = $props();

  let card = $state<HTMLElement>();
  const at = $derived(app.practice?.standing);
  const words = $derived(app.practice?.wordLevels[(at?.level ?? 1) - 1] ?? 0);
  const before = $derived(app.practice?.wordLevels[(at?.level ?? 1) - 2] ?? 0);
  const caps = practiceCaps();
  board(Layer.card, () => ({ caps, plain: true }));
  // svelte-ignore state_referenced_locally
  cardKeys(() => [{ keys: ["Enter", "Escape"], go: done }], () => card);
</script>

<div bind:this={card} class="card tray" role="status">
  <button type="button" class="next" aria-keyshortcuts="Enter" onclick={done}>
    <span class="what"><b>{T.level.at(at?.level ?? 1)}</b>{" "}<span>{T.level.words(words)}</span></span>
    <span class="new">
      <span class="label">{T.level.more(words - before)}</span>
      <span class="words">{#each app.practice?.newWords ?? [] as word (word)}{" "}<span>{word}</span>{/each}</span>
    </span>
    <span class="enter" aria-hidden="true">enter</span>
  </button>
</div>

<style>
  .card {
    width: 100%;
    height: 100%;
    padding: 12px 12px 16px;
    container-type: size;
  }
  /* the one thing to do next, as at the end of Basics: the only raised key here */
  .next {
    position: relative;
    display: flex;
    width: 100%;
    height: 100%;
    flex-direction: column;
    justify-content: space-between;
    gap: 6px;
    padding: 20px 24px 18px;
    border-radius: var(--round);
    background: var(--key);
    box-shadow:
      inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 78%, transparent),
      0 4px 0 var(--key-side);
    color: var(--sub);
    text-align: left;
    transition: translate 120ms var(--ease);
  }
  .next:hover {
    translate: 0 -2px;
  }
  .what {
    display: flex;
    align-items: baseline;
    gap: 14px;
    font: 500 15px/30px var(--font-ui);
    white-space: nowrap;
  }
  b {
    color: var(--ink);
    font-size: 24px;
    font-weight: 600;
  }
  .new {
    display: grid;
    gap: 2px;
    padding-right: 76px;
  }
  .label {
    font: 500 15px/20px var(--font-ui);
  }
  /* whole lines only: the words of a line with no room are not seen */
  .words {
    max-height: 84px;
    overflow: hidden;
    color: var(--ink);
    font: 500 27px/42px var(--font-mono);
    text-wrap: balance;
  }
  .enter {
    position: absolute;
    right: 24px;
    bottom: 24px;
    padding: 4px 6px;
    border: 1px solid color-mix(in srgb, var(--accent-line) 42%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent-line) 12%, transparent);
    color: var(--accent-text);
    font: 500 12px/1 var(--font-mono);
  }
  @container (max-height: 190px) {
    .next {
      padding: 10px 18px;
    }
    .new {
      gap: 0;
    }
    .words {
      max-height: 30px;
      font-size: 19px;
      line-height: 30px;
    }
    .words span:nth-child(n + 6) {
      display: none;
    }
    .enter {
      right: 18px;
      bottom: 14px;
    }
  }
  @container (max-height: 124px) {
    .next {
      justify-content: center;
      padding-block: 0;
    }
    .new {
      display: none;
    }
    .enter {
      bottom: calc(50% - 11px);
    }
  }
  @container (max-width: 520px) {
    .what > span,
    .enter {
      display: none;
    }
    .new {
      padding-right: 0;
    }
    .words {
      font-size: 17px;
    }
  }
  @media (forced-colors: active) {
    .next {
      outline: 2px solid Highlight;
    }
  }
</style>
