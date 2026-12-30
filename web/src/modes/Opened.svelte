<script lang="ts">
  // A round opened a letter: it stands alone in the place of the text, and the board under it shows its key and its finger.
  // Pressing it begins the next round. Space does not: it is the key most often pressed out of habit after a last word. A keyboard the typist has hidden stays
  // hidden, so nothing on the screen jumps.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { learnCaps } from "../typing/caps";
  import { cardKeys } from "./cardKeys";
  import { inkOf } from "./learn";

  let { letter, done }: { letter: string; done: () => void } = $props();

  let place = $state<HTMLElement>();
  cardKeys(() => [{ keys: [letter, "Enter", "Escape"], go: done }], () => place);
  const caps = $derived({ ...learnCaps(), [letter]: { arrived: true } });
  const event = {};
  board(Layer.card, () => ({
    caps,
    next: letter,
    event,
    shown: app.keyboard.learn,
    toggle: () => app.toggleKeyboard("learn"),
    fingers: app.hands,
    hands: { shown: app.hands, toggle: () => app.toggleHands() },
  }));
</script>

<div bind:this={place} class="new" role="status" style:--ink-letter={inkOf(letter)}>
  <h2><span class="title">{T.letter.newTitle}</span> <span class="letter">{letter}</span></h2>
  <span class="sr-only">{T.letter.by(fingerOf(letter))}</span>
  <button type="button" aria-label={T.letter.start} onclick={done}></button>
</div>

<style>
  .new {
    position: relative;
    width: fit-content;
    margin-inline: auto;
    --tall: calc(var(--lines) * var(--text-line));
  }
  h2 {
    display: flex;
    flex-direction: column-reverse;
    align-items: center;
  }
  /* a capital as tall as the text it stands for */
  .letter {
    height: var(--tall);
    color: var(--ink-letter);
    font: 500 calc(var(--tall) * 1.1) / var(--tall) var(--font-mono);
    text-transform: uppercase;
  }
  /* where the line under the text begins */
  .title {
    color: var(--ink);
    font-size: min(26px, var(--tall) * 0.36); /* always the smaller of the two */
    font-weight: 600;
    line-height: var(--line-room);
  }
  button {
    position: absolute;
    inset: 0;
    border-radius: var(--round);
  }
</style>
