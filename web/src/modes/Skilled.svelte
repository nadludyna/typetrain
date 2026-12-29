<script lang="ts">
  // Shown once in Learn to a user whose last rounds were already fast and accurate (config.Skilled): Practice suits
  // them better.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { learnCaps, quiet } from "../typing/caps";
  import Card from "./Card.svelte";
  import { whole } from "./look";
  import { latest } from "./result";

  let { done }: { done: () => void } = $props();

  /** The rounds the server judged by: config.Skilled.Rounds. */
  const LAST = 3;
  const rounds = $derived(app.learn?.history.rounds ?? []);
  const caps = quiet(learnCaps());
  board(Layer.card, () => ({ caps }));
</script>

<Card
  title={T.skilled.title}
  actions={[
    { keys: ["Enter"], chip: "enter", label: T.finish.start, go: () => app.go("practice") },
    { keys: ["Escape"], chip: "esc", label: T.finish.stay, go: done },
  ]}
>
  {T.skilled.why(whole(latest(rounds, LAST, (r) => r.wpm)), whole(latest(rounds, LAST, (r) => r.accuracy)))}
</Card>
