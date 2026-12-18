<script lang="ts">
  // A typist whose first Reinforce rounds came hard (config.ToLearn): Reinforce speeds up keys already found without
  // looking, Learn opens them one at a time. Said once, Skilled the other way round; Enter goes, Esc stays.
  import type { Snippet } from "svelte";
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";

  let { done, rail }: { done: () => void; rail?: Snippet } = $props();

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

<!-- in the places of the typing screen, as Skilled's card: the words where the text stands, the keyboard where it stands -->
<section class="flex w-full flex-1 flex-col gap-7">
  <div class="flex flex-1 flex-col justify-center gap-10 max-md:gap-8 short:gap-4">
    <!-- Animate only the card: the rail and keyboard must not move when it appears -->
    <div class="enter flex flex-col items-center justify-center gap-5 text-center">
      <div class="flex flex-col items-center gap-1.5">
        <h2 class="text-[30px] leading-tight font-semibold tracking-[-0.01em]">{T.toLearn.title}</h2>
        <p class="font-mono text-sm text-sub">{T.toLearn.rounds(middle((r) => r.wpm), middle((r) => r.accuracy))}</p>
      </div>
      <p class="max-w-[520px] text-base text-balance text-sub">{T.toLearn.why}</p>
      <span class="mt-1 flex items-center gap-6 font-mono text-[13px] font-medium text-sub">
        <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={() => app.go("learn")}><kbd class="kbd">enter</kbd>{T.toLearn.go}</button>
        <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={done}><kbd class="kbd">esc</kbd>{T.finish.stay}</button>
      </span>
    </div>
    {@render rail?.()}
  </div>

  <Board />
</section>
