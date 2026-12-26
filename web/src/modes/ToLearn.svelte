<script lang="ts">
  // Shown once in Practice to a user whose first rounds were slow or inaccurate (config.ToLearn): Learn suits them
  // better.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { practiceCaps } from "../typing/caps";
  import Card from "./Card.svelte";
  import { MEASURE } from "./look";
  import { HUE } from "../ui/hue";

  let { done }: { done: () => void } = $props();

  // the rounds the server judged by: the user's first, which are all there are; the median, as the server takes it, so
  // the numbers shown are the ones that led to this card
  const rounds = $derived(app.practice?.history.rounds ?? []);
  const middle = (f: (r: (typeof rounds)[number]) => number) => {
    const vs = rounds.map(f).sort((a, b) => a - b);
    const m = vs.length >> 1;
    return vs.length % 2 ? (vs[m] ?? 0) : ((vs[m - 1] ?? 0) + (vs[m] ?? 0)) / 2;
  };
  board(Layer.card, () => ({ caps: practiceCaps() }));
</script>

<Card
  title={T.toLearn.title}
  actions={[
    { keys: ["Enter"], chip: "enter", label: T.toLearn.go, hue: HUE.learn, go: () => app.go("learn") },
    { keys: ["Escape"], chip: "esc", label: T.finish.stay, go: done },
  ]}
>
  {T.toLearn.why(MEASURE.speed.whole(middle((r) => r.wpm)), MEASURE.accuracy.whole(middle((r) => r.accuracy)))}
</Card>
