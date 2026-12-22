<script lang="ts">
  // A letter has just unlocked. The board shows its key and the way to it from the home row (typing/Keyboard.svelte);
  // the card names the letter and its finger. The letter or Enter starts the round. Space does not: it is the key most
  // often pressed out of habit after a round's last word.
  import { fingerColor, homeKey } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { openCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { letter, done }: { letter: string; done: () => void } = $props();

  const rows = $derived(app.layout?.rows ?? []);
  const finger = $derived(rows.flat().find((k) => k.char === letter)?.finger ?? "");
  const row = $derived(rows.findIndex((r) => r.some((k) => k.char === letter)));

  const caps = openCaps();
  board(Layer.card, () => ({ caps, born: letter, help: false }));
</script>

<Card title="{T.letter.newTitle}:" {letter} actions={[{ keys: [letter, "Enter", "Escape"], chip: letter.toUpperCase(), label: T.letter.start, go: done }]}>
  <span class="finger-text" style:--finger={fingerColor(letter)}>{T.letter.by(finger)}</span>
  <!-- the board shows this as a moving fingertip -->
  {#if row === 0 || row === 2}<span class="sr-only">{T.letter.reach(row === 0 ? "up" : "down", homeKey(rows, letter))}</span>{/if}
</Card>
