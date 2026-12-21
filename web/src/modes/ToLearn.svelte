<script lang="ts">
  // A typist whose first Reinforce rounds came hard (config.ToLearn): Reinforce speeds up keys already found without
  // looking, Learn opens them one at a time. Said once, Skilled the other way round; Enter goes, Esc stays.
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";
  import { practiceCaps } from "../typing/caps";
  import Card from "./Card.svelte";

  let { done }: { done: () => void } = $props();

  // the rounds the server judged by: the typist's first, which are all there are; their middle, as the server takes
  // it, so one fast round among slow ones does not read as a fast typist told to go back
  const rounds = $derived(app.reinforce?.history.rounds ?? []);
  const middle = (f: (r: (typeof rounds)[number]) => number) => {
    const vs = rounds.map(f).sort((a, b) => a - b);
    const m = vs.length >> 1;
    return Math.round(vs.length % 2 ? (vs[m] ?? 0) : ((vs[m - 1] ?? 0) + (vs[m] ?? 0)) / 2);
  };
  layer(Rank.card, (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      app.go("learn");
    } else if (e.key === "Escape") {
      e.preventDefault();
      done();
    }
  });
</script>

<section class="flex min-h-0 w-full flex-1 flex-col">
  <Card title={T.toLearn.title}>
    <p class="max-w-[640px] text-[17px] font-medium text-pretty text-sub">
      <span class="text-ink">{T.toLearn.rounds(middle((r) => r.wpm), middle((r) => r.accuracy))}</span><br />{T.toLearn.why}
    </p>
    {#snippet keys()}
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={() => app.go("learn")}><kbd class="kbd">enter</kbd>{T.toLearn.go}</button>
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={done}><kbd class="kbd">esc</kbd>{T.finish.stay}</button>
    {/snippet}
  </Card>
  <Board caps={practiceCaps()} />
</section>
