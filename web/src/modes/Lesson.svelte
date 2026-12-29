<script lang="ts">
  // The end of a lesson: how right it was typed, and the letters the next one waits for. Those the lesson brought up to
  // their mark are filled in; the others are still to be typed better. Over it, on the way, the ring of the next letter
  // has come as far (Path.svelte).
  import { reduced } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { board, Layer } from "../typing/boardState.svelte";
  import { learnCaps, quiet } from "../typing/caps";
  import Card from "./Card.svelte";
  import { waitsFor } from "./learn";
  import { whole } from "./look";

  let { accuracy, before, done }: { accuracy: number; before: string[]; done: () => void } = $props();

  const caps = $derived(quiet(learnCaps()));
  board(Layer.card, () => ({ caps, shown: app.keyboard.learn, toggle: () => app.toggleKeyboard("learn") }));

  const left = $derived(app.learn ? waitsFor(app.learn) : []);
  const next = $derived(app.learn?.letters[app.learn.unlocked]?.char ?? "");
  const letters = $derived((app.learn?.letters ?? []).map((l) => l.char).filter((c) => before.includes(c) || left.includes(c)));
  const START_MS = 350; // what was missing before is seen before it fills in
  let seen = $state(reduced());
  $effect(() => {
    if (seen) return;
    const timer = setTimeout(() => (seen = true), START_MS);
    return () => clearTimeout(timer);
  });
</script>

<Card title={T.lesson.done(whole(accuracy))} actions={[{ keys: ["Enter", "Escape"], chip: "enter", label: T.lesson.next, go: done }]}>
  {#if next && left.length}
    <div class="step" role="img" aria-label={T.lesson.left(next, left)}>
      <span class="letters">{#each letters as c (c)}<b class="letter" class:ready={seen && !left.includes(c)}>{c}</b>{/each}</span>
      <svg width="22" height="12" viewBox="0 0 22 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 6h19M15.5 1.5 20 6l-4.5 4.5" /></svg>
      <b class="letter next">{next}</b>
    </div>
  {/if}
</Card>

<style>
  .step {
    --size: 40px;
    display: flex;
    height: 54px;
    padding-top: 12px;
    align-items: center;
    gap: 16px;
    color: var(--off);
  }
  /* as many as one line has room for */
  .letters {
    display: flex;
    height: var(--size);
    flex-wrap: wrap;
    gap: 8px;
    overflow: hidden;
  }
  svg,
  .next {
    flex: none;
  }
  .letter {
    display: grid;
    width: var(--size);
    height: var(--size);
    place-items: center;
    border-radius: 50%;
    background: var(--ghost);
    color: var(--ink);
    font: 600 18px/1 var(--font-ui);
    text-transform: uppercase;
    transition:
      background-color 500ms var(--ease),
      color 500ms var(--ease);
  }
  .ready {
    background: var(--progress);
    color: var(--paper);
  }
  .next {
    border: 2px solid var(--ghost);
    background: none;
    color: var(--off);
  }
  @media (max-height: 39.99em) {
    .step {
      --size: 30px;
      height: 36px;
      padding-top: 6px;
    }
    .letter {
      font-size: 15px;
    }
  }
  @media (max-width: 39.94em) {
    .step {
      --size: 30px;
      gap: 10px;
    }
    .letters {
      gap: 5px;
    }
    .letter {
      font-size: 15px;
    }
  }
  @media (forced-colors: active) {
    .letter {
      border: 1px solid CanvasText;
    }
    .ready {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
    .next {
      border-color: GrayText;
      color: GrayText;
    }
  }
</style>
