<script lang="ts">
  // Shown once in Learn to a user whose last rounds were already fast and accurate (config.Skilled): Practice suits
  // them better.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/board.svelte";
  import { openCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { done }: { done: () => void } = $props();

  /** The rounds the server judged by: config.Skilled.Rounds, the last three. */
  const LAST = 3;
  const last = $derived((app.learn?.history.rounds ?? []).slice(-LAST));
  const mean = (f: (r: (typeof last)[number]) => number) =>
    last.length ? Math.round(last.reduce((s, r) => s + f(r), 0) / last.length) : 0;
  const caps = openCaps();
  board(Layer.card, () => ({ caps }));
</script>

<Card
  title={T.skilled.title}
  actions={[
    { keys: ["Enter"], chip: "enter", label: T.finish.start, go: () => app.go("practice") },
    { keys: ["Escape"], chip: "esc", label: T.finish.stay, go: done },
  ]}
>
  {T.skilled.why(mean((r) => r.wpm), mean((r) => r.accuracy))}
</Card>
