<script lang="ts">
  // A round opened a letter: its name, its finger, the first words it brings and, on the board, its key lit. Pressing it begins the next round.
  // Space does not: it is the key most often pressed out of habit after a last word. A keyboard the typist has hidden stays
  // hidden, so nothing on the screen jumps.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { learnCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { letter, words, done }: { letter: string; words: string[]; done: () => void } = $props();

  const finger = $derived(fingerOf(letter));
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

<Card title={T.letter.newTitle} {letter} {words} actions={[{ keys: [letter, "Enter", "Escape"], chip: letter.toUpperCase(), label: T.letter.start, go: done }]}>
  {T.letter.by(finger)}
</Card>
