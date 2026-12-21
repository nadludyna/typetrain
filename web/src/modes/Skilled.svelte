<script lang="ts">
  // A typist whose last Learn rounds were fast and right (config.Skilled): Learn teaches from zero, Reinforce is
  // where their speed goes on. Said once; Enter goes, Esc stays in Learn.
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
  import { learnCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { done }: { done: () => void } = $props();

  /** The rounds the server judged by: config.Skilled.Rounds, the last three. */
  const LAST = 3;
  const last = $derived((app.learn?.history.rounds ?? []).slice(-LAST));
  const mean = (f: (r: (typeof last)[number]) => number) =>
    last.length ? Math.round(last.reduce((s, r) => s + f(r), 0) / last.length) : 0;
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
  <Card title={T.skilled.title}>
    <p class="max-w-[640px] text-[17px] font-medium text-pretty text-sub">
      <span class="text-ink">{T.skilled.rounds(mean((r) => r.wpm), mean((r) => r.accuracy))}</span><br />{T.skilled.why}
    </p>
    {#snippet keys()}
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={() => app.go("reinforce")}><kbd class="kbd">enter</kbd>{T.finish.start}</button>
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={done}><kbd class="kbd">esc</kbd>{T.finish.stay}</button>
    {/snippet}
  </Card>
  <Board caps={learnCaps()} />
</section>
