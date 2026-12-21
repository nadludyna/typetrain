<script lang="ts">
  // Learn's last letter is open: the whole board lit, how long it took, and
  // Reinforce as the next step with the numbers it starts from. Enter goes on;
  // Esc stays in Learn.
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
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
  const words = $derived(app.reinforce?.wordLevels[0] ?? 200);
  layer(Rank.card, (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      app.go("reinforce");
    } else if (e.key === "Escape") {
      e.preventDefault();
      done();
    }
  });
</script>

<section class="flex min-h-0 w-full flex-1 flex-col">
  <Card title={T.finish.title}>
    <p class="text-[17px] font-medium text-sub">{T.finish.took(letters.length, days, app.learn?.history.count ?? 0)}</p>
    <p class="text-[17px] font-medium text-sub">
      <b class="font-mono text-ink">{words}</b> {T.finish.words}, <b class="font-mono text-accent-text">{speed} {T.live.wpm}</b> {T.finish.speed}
    </p>
    {#snippet keys()}
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={() => app.go("reinforce")}><kbd class="kbd">enter</kbd>{T.finish.start}</button>
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={done}><kbd class="kbd">esc</kbd>{T.finish.stay}</button>
    {/snippet}
  </Card>
  <!-- every key full: the wave of colours runs over the board once -->
  <Board caps={all} wave />
</section>
