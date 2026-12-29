<script lang="ts">
  // A lesson opened a letter: its name, its finger and, on the board, its key lit. Pressing it begins the next lesson.
  // Space does not: it is the key most often pressed out of habit after a last word. A keyboard the typist has hidden stays
  // hidden, so nothing on the screen jumps.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { learnCaps, quiet } from "../typing/caps";
  import Card from "./Card.svelte";

  let { letter, done }: { letter: string; done: () => void } = $props();

  const caps = $derived({ ...quiet(learnCaps()), [letter]: { arrived: true } });
  const event = {};
  board(Layer.card, () => ({ caps, next: letter, event, shown: app.keyboard.learn, toggle: () => app.toggleKeyboard("learn") }));
</script>

<Card title={T.letter.newTitle} {letter} actions={[{ keys: [letter, "Enter", "Escape"], chip: letter.toUpperCase(), label: T.letter.start, go: done }]}>
  {T.letter.by(fingerOf(letter))}
</Card>
