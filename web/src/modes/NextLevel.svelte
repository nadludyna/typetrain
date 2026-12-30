<script lang="ts">
  // The rounds have passed a level: the next one, on a tray as the board's, with the key that begins it lit. What it
  // has, as the row over its rounds will say, and what makes it harder: how many rarer words, and a few of them from
  // all over them. That the level before is passed is said in the row over it (Level.svelte). A letter does not start
  // the round here, as after a new letter: no one letter is new.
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
    <span class="enter go-key" aria-hidden="true">enter</span>
  </button>
</div>

<style>
  .card {
    width: 100%;
    height: 100%;
    padding: 12px 12px 16px;
    container-type: size;
  }
  /* there is nothing to choose, so the tray itself is the button, with no plate on it */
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
    color: var(--sub);
    text-align: left;
  }
  .next:hover .enter {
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
    padding-right: 88px;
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
      bottom: calc(50% - 15px);
    }
  }
  @container (max-width: 520px) {
    .what > span {
      display: none;
    }
    /* beside the level: under it the words need the whole width */
    .enter {
      top: 20px;
      bottom: auto;
    }
    .new {
      padding-right: 0;
    }
    .words {
      font-size: 17px;
    }
  }
  @container (max-width: 520px) and (max-height: 190px) {
    .enter {
      top: 10px;
    }
  }
  @container (max-width: 520px) and (max-height: 124px) {
    .enter {
      top: calc(50% - 15px);
    }
  }
  @media (forced-colors: active) {
    .next {
      outline: 2px solid Highlight;
    }
  }
</style>
