<script lang="ts">
  // The end of Learn, every letter open: how long it took, the speed of the last rounds, and Practice as the next step.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { fullCaps } from "../typing/caps";
  import Card from "./Card.svelte";
  import { latest } from "./result";

  let { done }: { done: () => void } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  const all = $derived(fullCaps(letters.map((l) => l.char)));
  const LAST = 10; // the rounds the speed is the mean of
  const speed = $derived(Math.round(latest(app.learn?.history.rounds ?? [], LAST, (r) => r.wpm)));
  const event = {}; // the wave runs once for this card
  board(Layer.card, () => ({ caps: all, wave: true, event }));
</script>

<Card
  title={T.finish.title(letters.length)}
  actions={[
    { keys: ["Enter"], chip: "enter", label: T.finish.start, go: () => app.go("practice") },
    { keys: ["Escape"], chip: "esc", label: T.finish.stay, go: done },
  ]}
>
  {T.finish.took(app.learn?.days ?? 0, app.learn?.history.count ?? 0, speed)}
</Card>
