<script lang="ts">
  // How the site teaches: the three stages in a sentence each, above the board, which shows an example of what the
  // sentences are about: mastered keys, the one in progress, the one that unlocks next. Esc, the key in the board's
  // corner, closes it. The source code is linked here.
  import { layer, Rank } from "../core/route.svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { type Caps, fullCaps } from "../typing/caps";
  import { tip } from "../ui/tip";

  const GITHUB =
    "M12 2a10 10 0 0 0-3.2 19.5c.5.1.7-.2.7-.5v-1.7c-2.8.6-3.4-1.3-3.4-1.3-.5-1.2-1.1-1.5-1.1-1.5-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.7 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 5 0c1.9-1.3 2.7-1 2.7-1 .5 1.4.2 2.4.1 2.7.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A10 10 0 0 0 12 2z";

  const mark = $derived(app.learn?.mastery ?? 95);
  const stages = $derived([
    { name: T.nav.basics, text: T.guide.basics },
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
  // the sentence about the controls, its keys drawn as keys: split leaves them in the odd places
  const keyed = $derived(T.name.controls.split(/(Shift|Tab)/).map((part) => part.replace(/^\+$/, " ")));
  const close = () => (app.over = "");
  board(Layer.page, () => ({ caps, corner: { key: "esc", name: T.stats.back, press: close } }));
  layer(
    Rank.stats,
    (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      close();
    },
    () => app.over === "guide",
  );
</script>

<section class="flex flex-col pt-(--head-room) short:pt-2 phone:pt-0" aria-labelledby="guide-title">
  <div class="flex items-center justify-between gap-6">
    <h2 id="guide-title" class="headline">{T.guide.open}</h2>
    <span class="ml-auto text-[15px] font-medium text-sub max-md:hidden phone:hidden">{#each keyed as part, i (i)}{#if i % 2}<kbd class="kbd">{part}</kbd>{:else}{part}{/if}{/each}</span>
    <a href="https://github.com/nadludyna/typetrain" target="_blank" rel="noreferrer" aria-label={T.page.github} class="icon-button ctl -mr-2" use:tip={T.page.github}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={GITHUB} /></svg>
    </a>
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
