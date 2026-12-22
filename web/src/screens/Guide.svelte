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
    if (work) out[work] = { fill: 0.76, num: "89%", show: true, work: true, tip: T.guide.ring(mark), name: `${work.toUpperCase()}. ${T.guide.ring(mark)}` };
    if (next) out[next] = { fill: 0, ahead: true, tip: T.letter.next, name: `${next.toUpperCase()}. ${T.letter.next}` };
    return out;
  });
  board(Layer.page, () => ({ caps }));

  layer(
    Rank.stats,
    (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        app.guideOpen = false;
      }
    },
    () => app.guideOpen,
  );
</script>

<section class="flex flex-col" aria-labelledby="guide-title">
  <h2 id="guide-title" class="h-(--head-room) max-[59.94rem]:h-auto max-[59.94rem]:pb-4 text-[20px] leading-[30px] font-semibold">{T.guide.title}</h2>
  <ol class="grid grid-cols-3 gap-8 max-sm:grid-cols-1 max-sm:gap-5">
    {#each stages as s, i (i)}
      <li class="flex flex-col gap-1.5">
        <span class="flex items-baseline gap-2.5">
          <span class="font-mono text-[15px] font-semibold text-accent-text">{i + 1}</span>
          <b class="text-[22px] leading-tight font-semibold">{s.name}</b>
        </span>
        <p class="text-[15px] leading-[1.5] font-medium text-pretty text-sub">{s.text}</p>
      </li>
    {/each}
  </ol>
</section>
