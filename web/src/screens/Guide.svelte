<script lang="ts">
  // How the site teaches: its three modes as the stops of one line, with a sentence each, above the board, which shows an
  // example of what the sentences are about: mastered keys, the one in progress, the one that unlocks next. Esc, the key in
  // the board's corner, closes it; a stop opens its mode.
  import { layer, Rank } from "../core/route.svelte";
  import { app, SCREENS } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import KeyLine from "../modes/KeyLine.svelte";
  import { type Caps, fullCaps, learnWay } from "../typing/caps";
  import Route from "../ui/Route.svelte";

  const mark = $derived(app.learn?.mastery ?? 95);
  const texts = $derived({ basics: T.guide.basics, learn: T.guide.learn(mark), practice: T.guide.practice });
  const stops = $derived(
    SCREENS.map((id) => ({ label: T.nav[id], text: texts[id], button: true, here: !app.asking && id === app.screen, pick: () => app.choose(id) })),
  );

  // the example: Learn after its first letters, in the real order of the letters
  const order = $derived((app.learn?.letters ?? []).map((l) => l.char));
  const caps = $derived.by((): Caps => {
    const [work, next] = [order[10], order[11]];
    const out = fullCaps(order.slice(0, 10));
    if (work) out[work] = { fill: learnWay(89), num: "89%", show: true, work: true, tip: T.guide.work(mark), name: `${work.toUpperCase()}. ${T.guide.work(mark)}` };
    if (next) out[next] = { fill: 0, ahead: true, caption: T.letter.ahead, tip: T.letter.opens(1), name: `${next.toUpperCase()}. ${T.letter.opens(1)}` };
    return out;
  });
  const close = () => (app.over = "");
  board(Layer.page, () => ({ caps, label: line, back: close }));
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

{#snippet line()}<KeyLine />{/snippet}

<section class="flex flex-col pt-2 phone:pt-0" aria-labelledby="guide-title">
  <div class="flex items-center justify-between gap-6">
    <h2 id="guide-title" class="headline">{T.guide.open}</h2>
    <!-- the two keys of the page that nothing on the board says -->
    <p class="flex items-center gap-x-6 text-[15px] font-medium whitespace-nowrap text-sub lowercase phone:hidden max-md:hidden">
      <span class="flex items-center gap-2"><kbd class="kbd">tab</kbd>{T.result.again}</span>
      <span class="flex items-center gap-2"><kbd class="kbd">alt K</kbd>{T.keyboard.hide}</span>
    </p>
  </div>
  <div class="mt-3 short:mt-1"><Route {stops} label={T.page.modes} /></div>
</section>
