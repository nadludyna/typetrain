<script lang="ts">
  // The row over Learn's text: the 26 letters in the order they open, each a key. While a round is typed the key of a
  // letter fills up with its finger's colour word by word, and is whole in it once the letter is learnt. The one
  // the round is about glows. Learn chooses it: there is nothing to press here.
  import { fingerColor } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts";
  import { tip } from "../ui/tip";
  import { marks } from "./marks.svelte";

  let { finished }: { /** no letter is left to learn */ finished: boolean } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  const open = $derived(app.learn?.unlocked ?? 0);
  const about = $derived(finished ? "" : marks.aim?.letter || app.learn?.focus);
</script>

<ol aria-label={T.letter.openOf(open, letters.length)} data-letters>
  {#each letters as l (l.char)}
    {const fill = $derived(l.char === about ? (marks.letter ?? l.level) : l.level)}
    {const level = $derived(`${fill}%`)}
    <li class={["hue", { open: l.open, done: fill >= 100, about: l.char === about }]} style:--c={fingerColor(l.char)}>
      {#if l.open}
        <span class="key" role="img" aria-label="{l.char.toUpperCase()} {level}" {@attach tip(() => level)}
          ><i class="fill" style:clip-path="inset({100 - fill}% 0 0)"></i><span>{l.char}</span></span
        >
      {:else}<span class="closed">{l.char}</span>{/if}
    </li>
  {/each}
</ol>

<style>
  ol {
    margin-block: auto 24px; /* 16px over the tray of the text, which reaches 8px into the row */
    --tall: min(36px, var(--top-row) - 20px);
    display: grid;
    grid-template-columns: repeat(26, minmax(0, 1fr));
    gap: clamp(3px, 0.4vw, 6px);
  }
  .key,
  .closed {
    position: relative;
    transition: box-shadow 160ms var(--ease);
    display: grid;
    width: 100%;
    height: var(--tall);
    place-items: center;
    border-radius: 8px;
    background: color-mix(in srgb, var(--ghost) 48%, transparent);
    color: var(--key-off);
    font: 600 calc(var(--note) * var(--label))/1 var(--font-ui);
    text-transform: uppercase;
  }
  .key {
    background: var(--key);
    box-shadow: inset 0 0 0 1px var(--ghost);
    color: var(--ink);
    overflow: hidden;
  }
  .key > span {
    position: relative;
  }
  .done .key {
    color: var(--tint);
  }
  .fill {
    position: absolute;
    inset: 0;
    background: var(--tint-face);
    transition: clip-path 160ms var(--ease);
  }
  /* what the round is about: it glows in its finger's colour */
  .about :is(.key, .closed) {
    box-shadow:
      0 0 0 1.5px var(--lit-face),
      0 0 16px 1px color-mix(in oklab, var(--lit-face) 55%, transparent);
    color: var(--ink);
  }
  @media (max-width: 59.94em) and (min-height: 41em), (max-width: 59.94em) and (orientation: portrait) {
    .key,
    .closed {
      border-radius: 6px;
      font-size: var(--note);
    }
  }
  @media (forced-colors: active) {
    .key {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
    .fill {
      forced-color-adjust: none;
      background: Highlight;
      opacity: 0.4;
    }
    .about :is(.key, .closed) {
      outline: 3px solid Highlight;
    }
    .closed {
      color: GrayText;
    }
  }
  /* no room for 26 letters beside each other */
  @media (max-width: 39.94em) and (orientation: portrait) {
    ol {
      --tall: min(38px, (var(--top-row) - 22px) / 2); /* two rows, and air over the text */
      grid-template-columns: repeat(13, minmax(0, 1fr));
    }
  }
</style>
