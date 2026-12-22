<script lang="ts">
  // How the site teaches: the three stages in a sentence each, above the board, which shows an example of what the
  // sentences are about: mastered keys, the one in progress, the one that unlocks next. Esc closes it.
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/board.svelte";
  import { type Caps, fullCaps } from "../typing/caps";

  const mark = $derived(app.learn?.mastery ?? 95);
  const stages = $derived([
    { name: T.nav.welcome, text: T.guide.basics },
    { name: T.nav.learn, text: T.guide.learn },
    { name: T.nav.practice, text: T.guide.practice },
  ]);

  // the example: Learn after its first letters, in the real order of the letters
  const order = $derived((app.learn?.letters ?? []).map((l) => l.char));
  const caps = $derived.by((): Caps => {
    const [work, next] = [order[10], order[11]];
    const out = fullCaps(order.slice(0, 10));
    if (work) out[work] = { fill: 0.81, num: "89%", show: true, work: true, tip: T.guide.work(mark), name: `${work.toUpperCase()}. ${T.guide.work(mark)}` };
    if (next) out[next] = { fill: 0, ahead: true, tip: T.letter.opens(1), name: `${next.toUpperCase()}. ${T.letter.opens(1)}` };
    return out;
  });
  board(Layer.page, () => ({ caps }));

  const close = () => (app.guideOpen = false);
  layer(
    Rank.stats,
    (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close();
    },
    () => app.guideOpen,
  );
</script>

<section class="flex flex-col pt-(--head-room) short:pt-2 phone:pt-0" aria-labelledby="guide-title">
  <div class="flex items-center justify-between gap-6">
    <h2 id="guide-title" class="headline">{T.guide.open}</h2>
    <button type="button" class="ctl -mr-2 flex flex-none items-center gap-2 rounded-lg px-2 py-1.5 text-[16px] leading-6 font-medium text-sub" onclick={close}><kbd class="kbd">esc</kbd>{T.stats.back}</button>
  </div>
  <ol class="mt-1 grid grid-cols-3 gap-8 max-md:grid-cols-1 max-md:gap-5">
    {#each stages as s (s.name)}
      <li>
        <b class="text-[20px] leading-7 font-semibold">{s.name}</b>
        <p class="note text-pretty">{s.text}</p>
      </li>
    {/each}
  </ol>
</section>
