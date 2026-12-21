<script lang="ts">
  // The end of Learn, every letter open: how long it took, and Practice as the next step.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/board.svelte";
  import { fullCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { done }: { done: () => void } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  const all = $derived(fullCaps(letters.map((l) => l.char)));
  const rounds = $derived(app.learn?.history.rounds ?? []);
  const days = $derived.by(() => {
    const first = rounds.reduce((min, r) => Math.min(min, Date.parse(r.finishedAt)), Date.now());
    return Math.max(1, Math.ceil((Date.now() - first) / 86_400_000));
  });
  const speed = $derived.by(() => {
    const last = rounds.slice(-10);
    return last.length ? Math.round(last.reduce((s, r) => s + r.wpm, 0) / last.length) : 0;
  });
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
  {T.finish.took(days, app.learn?.history.count ?? 0, speed)}
</Card>
