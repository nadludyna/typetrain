<script lang="ts">
  // A letter has just unlocked. The board shows its key, the way to it from the home row and, on the hands, its finger
  // (typing/Keyboard.svelte); the card names the letter and says how far the line goes now. The letter or Enter starts the
  // round. Space does not: it is the key most often pressed out of habit after a round's last word.
  import { fingerOf, homeKey } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { openCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { letter, done }: { letter: string; done: () => void } = $props();

  const rows = $derived(app.layout?.rows ?? []);
  const row = $derived(rows.findIndex((r) => r.some((k) => k.char === letter)));
  const letters = $derived(app.learn?.letters ?? []);

  const caps = openCaps();
  board(Layer.card, () => ({ caps, born: letter, help: false }));
</script>

<Card title="{T.letter.newTitle}:" {letter} actions={[{ keys: [letter, "Enter", "Escape"], chip: letter.toUpperCase(), label: T.letter.start, go: done }]}>
  <p class="first-letter:uppercase">{T.letter.openOf(letters.findIndex((l) => l.char === letter) + 1, letters.length)}</p>
  <!-- the board shows this: a finger of a hand, and the fingertip that moves to the key -->
  <span class="sr-only">{T.letter.by(fingerOf(letter))}.{#if row === 0 || row === 2}{" "}{T.letter.reach(row === 0 ? "up" : "down", homeKey(rows, letter))}{/if}</span>
</Card>
