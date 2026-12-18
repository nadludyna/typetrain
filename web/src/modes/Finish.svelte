<script lang="ts">
  // Learn's last letter is open: the whole board lit, how long it took, and
  // Reinforce as the next step with the numbers it starts from. Enter goes on;
  // Esc stays in Learn.
  import type { Snippet } from "svelte";
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Board from "../typing/Board.svelte";

  let { done, rail }: { done: () => void; rail?: Snippet } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  const all = $derived(new Set(letters.map((l) => l.char)));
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

<!-- in the places of the typing screen: the title and the way on where the text stands, the keyboard where it stands.
     No box: the numbers Reinforce starts from stand in a row under the title, the keys to go on under them -->
<section class="flex w-full flex-1 flex-col gap-7">
  <!-- the card and the mode's rail under it, one group in the middle of the room over the keyboard, as a round's text
       and its rail stand -->
  <div class="flex flex-1 flex-col justify-center gap-14 max-md:gap-8">
  <!-- Animate only the card: the rail and keyboard must not move when it appears -->
  <div class="enter flex flex-col items-center justify-center gap-5 text-center">
    <div class="flex flex-col items-center gap-1.5">
      <h2 class="text-[30px] leading-tight font-semibold tracking-[-0.01em]">{T.finish.title}</h2>
      <p class="font-mono text-sm text-sub">{T.finish.took(letters.length, days, app.learn?.history.count ?? 0)}</p>
    </div>
    <!-- three equal columns, so the gaps between them are equal whatever the labels' length -->
    <div class="grid w-full max-w-[720px] grid-cols-3 items-start gap-6 max-md:grid-cols-1 max-md:gap-4">
      <div class="flex flex-col gap-1">
        <b class="text-xl font-semibold">{T.nav.reinforce}</b>
        <span class="font-mono text-[13px] font-medium text-balance text-accent-text lowercase">{T.finish.next}</span>
      </div>
      <div class="flex flex-col gap-1">
        <b class="font-mono text-xl font-semibold">{words}</b>
        <span class="font-mono text-[13px] font-medium text-balance text-sub lowercase">{T.finish.words}</span>
      </div>
      <div class="flex flex-col gap-1">
        <b class="font-mono text-xl font-semibold text-accent-text">{speed}<span class="ml-1 text-sm font-medium text-sub">{T.live.wpm}</span></b>
        <span class="font-mono text-[13px] font-medium text-balance text-sub lowercase">{T.finish.speed}</span>
      </div>
    </div>
    <!-- the keys to go on are buttons too, for a mouse -->
    <span class="mt-1 flex items-center gap-6 font-mono text-[13px] font-medium text-sub">
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={() => app.go("reinforce")}><kbd class="kbd">enter</kbd>{T.finish.start}</button>
      <button type="button" class="ctl -mx-1.5 -my-1 rounded-md flex items-center gap-1.5 px-1.5 py-1" onclick={done}><kbd class="kbd">esc</kbd>{T.finish.stay}</button>
    </span>
  </div>
  {@render rail?.()}
  </div>

  <Board open={all} />
</section>
