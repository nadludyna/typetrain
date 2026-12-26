<script lang="ts">
  // The rounds have opened a new word level: the train goes on to it along the line of all levels, and under the line are
  // the first of the words it brings. A letter does not start the round here, as after a new letter: no one letter is new.
  import { reduced } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { quietCaps } from "../typing/caps";
  import Route, { type Stop } from "../ui/Route.svelte";
  import Card from "./Card.svelte";
  import { HUE } from "../ui/hue";

  let { level, done }: { level: number; done: () => void } = $props();

  const REST_MS = 350; // the train stands at the old level for so long, or nobody would see it leave
  const RIDE_MS = 1100;

  const sizes = $derived(app.practice?.wordLevels ?? []);
  let gone = $state(reduced()); // it has left the old level
  let here = $state(reduced()); // and is at the new one
  $effect(() => {
    if (here) return;
    const leaves = setTimeout(() => (gone = true), REST_MS);
    const comes = setTimeout(() => (here = true), REST_MS + RIDE_MS * 0.6); // the easing has it there by then
    return () => {
      clearTimeout(leaves);
      clearTimeout(comes);
    };
  });
  const at = $derived(here ? level : level - 1);
  const stops = $derived(
    sizes.map(
      (n, i): Stop => ({ label: T.words(n), here: i + 1 === at, done: i + 1 < at, way: i + 1 < level - 1 || (i + 1 === level - 1 && gone) ? 1 : 0 }),
    ),
  );

  const caps = quietCaps();
  board(Layer.card, () => ({ caps, help: false }));
</script>

<Card title={T.newWords.title(sizes[level - 1] ?? 0)} actions={[{ keys: ["Enter", "Escape"], chip: "enter", label: T.letter.start, go: done }]}>
  <div class="route" style:--ride="{RIDE_MS}ms"><Route {stops} label={T.level.label} /></div>
  {#if app.practice?.newWords.length}
    <p class="words" class:here
      ><span class="sr-only">{T.newWords.some}:</span>{#each app.practice.newWords as word (word)}{" "}<span class="word" style:--c={HUE.levels}>{word}</span>{/each}</p
    >
  {/if}
</Card>

<style>
  .route {
    padding-top: 2px;
  }
  /* words on plates, not a line of text: there is nothing to type here, and nothing to press, so they have no side as the
     keys of the page do. As many as the window has room for: the plates of
     a second line are not seen */
  .words {
    display: flex;
    height: 32px;
    margin: 5px 0 -8px;
    flex-wrap: wrap;
    gap: 6px;
    overflow: hidden;
    opacity: 0;
    translate: -24px 0;
    transition:
      opacity 260ms var(--ease),
      translate 420ms var(--ease);
  }
  .words.here {
    opacity: 1;
    translate: 0 0;
  }
  .word {
    height: 29px;
    padding: 0 11px;
    border-radius: 7px;
    background: color-mix(in srgb, var(--c) 16%, transparent);
    color: var(--ink);
    font: 500 18px/27px var(--font-mono);
  }
  /* two lines of text have their place here (app.css, short) */
  @media (max-height: 39.99em) {
    .route {
      padding-top: 0;
    }
    .words {
      height: 25px;
      margin: 0 0 -2px;
    }
    .word {
      height: 22px;
      font-size: 15px;
      line-height: 20px;
    }
  }
</style>
