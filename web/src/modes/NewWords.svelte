<script lang="ts">
  // The rounds have passed a level: its name, and the first of the words that the next one brings. The next one itself is
  // in the row over the card (Level.svelte). A letter does not start the round here, as after a new letter: no one letter is new.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { practiceCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { done }: { done: () => void } = $props();

  const SOME = 6; // they stand in one line, beside the button
  const caps = practiceCaps();
  board(Layer.card, () => ({ caps, plain: true }));
</script>

<Card title={T.level.done((app.practice?.standing.level ?? 2) - 1)} actions={[{ keys: ["Enter", "Escape"], chip: "enter", label: T.letter.start, go: done }]}>
  {#if app.practice?.newWords.length}
    <p class="words"
      ><span class="new">{T.level.new}</span>{#each app.practice.newWords.slice(0, SOME) as word (word)}{" "}<span class="word">{word}</span>{/each}</p
    >
  {/if}
</Card>

<style>
  /* words on plates, not a line of text: there is nothing to type here, and nothing to press, so they have no side as the
     keys of the page do. As many as the window has room for: the plates of a second line are not seen */
  .words {
    display: flex;
    height: 54px;
    padding-top: 14px;
    flex-wrap: wrap;
    gap: 14px 8px;
    overflow: hidden;
  }
  .new {
    margin-right: 6px;
    line-height: 36px;
  }
  .word {
    height: 36px;
    padding: 0 13px;
    border-radius: 9px;
    background: var(--key);
    color: var(--ink);
    font: 500 19px/34px var(--font-mono);
  }
  @media (max-height: 39.99em) {
    .words {
      height: 36px;
      padding-top: 8px;
      gap: 8px 6px;
    }
    .new {
      line-height: 27px;
    }
    .word {
      height: 27px;
      font-size: 15px;
      line-height: 25px;
    }
  }
</style>
