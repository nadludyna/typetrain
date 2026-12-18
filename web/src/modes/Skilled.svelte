<script lang="ts">
  // A typist whose last Learn rounds were fast and right (config.Skilled): Learn teaches from zero, Reinforce is
  // where their speed goes on. Said once; Enter goes, Esc stays in Learn.
  import type { Snippet } from "svelte";
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";

  let { done, rail }: { done: () => void; rail?: Snippet } = $props();

  /** The rounds the server judged by: config.Skilled.Rounds, the last three. */
  const LAST = 3;
  const last = $derived((app.learn?.history.rounds ?? []).slice(-LAST));
  const mean = (f: (r: (typeof last)[number]) => number) =>
    last.length ? Math.round(last.reduce((s, r) => s + f(r), 0) / last.length) : 0;
  const open = $derived(new Set((app.learn?.letters ?? []).filter((l) => l.open).map((l) => l.char)));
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

<!-- in the places of the typing screen, as the finish card: the words where the text stands, the keyboard where it stands -->
<section class="flex w-full flex-1 flex-col gap-7">
  <!-- the card and the mode's rail under it, one group in the middle of the room over the keyboard, as a round's text
       and its rail stand -->
  <div class="flex flex-1 flex-col justify-center gap-10 max-md:gap-8 short:gap-4">
  <!-- Animate only the card: the rail and keyboard must not move when it appears -->
  <div class="enter flex flex-col items-center justify-center gap-5 text-center">
    <div class="flex flex-col items-center gap-1.5">
      <h2 class="text-[30px] leading-tight font-semibold tracking-[-0.01em]">{T.skilled.title}</h2>
      <p class="font-mono text-sm text-sub">{T.skilled.rounds(mean((r) => r.wpm), mean((r) => r.accuracy))}</p>
    </div>
    <p class="max-w-[520px] text-base text-balance text-sub">{T.skilled.why}</p>
    <span class="mt-1 flex items-center gap-6 font-mono text-[13px] font-medium text-sub">
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={() => app.go("reinforce")}><kbd class="kbd">enter</kbd>{T.finish.start}</button>
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={done}><kbd class="kbd">esc</kbd>{T.finish.stay}</button>
    </span>
  </div>
  {@render rail?.()}
  </div>

  <Board {open} />
</section>
