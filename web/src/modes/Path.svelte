<script lang="ts">
  // The row over Learn's text: the 26 letters in the order they open, each a key. While a round is typed the key of a
  // letter fills up with its finger's colour as its accuracy grows, and is whole in it once the letter is mastered. The one
  // the round is about stands out of the row, in a check the one it opens. Learn chooses it: there is nothing to press here.
  import { fingerOf } from "../core/keys";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { tip } from "../ui/tip";
  import { checkOf } from "./learn";
  import { marks } from "./marks.svelte";

  let { fresh }: { fresh: string } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  const open = $derived(app.learn?.unlocked ?? 0);
  // in a check: the letter it opens
  const about = $derived(fresh || (checkOf(app.learn) ? letters[open]?.char : undefined) || app.learn?.focus);
</script>

<ol aria-label={T.letter.openOf(open, letters.length)} data-letters>
  {#each letters as l (l.char)}
    {const mark = $derived(marks.now[l.char] ?? l)}
    {const level = $derived(`${Math.floor(mark.level)}%`)}
    <li class={["hue", { open: l.open, done: l.open && mark.done, about: l.char === about }]} style:--c={app.layout?.fingers[fingerOf(l.char)]?.color}>
      {#if l.open}
        <span class="key" role="img" aria-label="{l.char.toUpperCase()} {level}" {@attach tip(() => level)}
          ><i class="fill" style:clip-path="inset({100 - mark.level}% 0 0)"></i><span>{l.char}</span></span
        >
      {:else}<span class="closed">{l.char}</span>{/if}
    </li>
  {/each}
</ol>

<style>
  ol {
    --tall: min(38px, var(--top-row) - 10px);
    display: grid;
    grid-template-columns: repeat(26, minmax(0, 1fr));
    gap: clamp(3px, 0.4vw, 6px);
  }
  li {
    transition: translate 180ms var(--ease);
  }
  .key,
  .closed {
    position: relative;
    display: grid;
    width: 100%;
    height: var(--tall);
    place-items: center;
    border-radius: 8px;
    background: color-mix(in srgb, var(--ghost) 42%, transparent);
    color: var(--key-off);
    font: 600 15px/1 var(--font-ui);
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
    transition: clip-path 260ms var(--ease);
  }
  /* what the round is about: out of the row, on a line of its finger's colour */
  .about {
    position: relative;
    translate: 0 -4px;
  }
  .about .closed {
    box-shadow: inset 0 0 0 2px var(--lit-face);
    color: var(--ink);
  }
  .about::after {
    content: "";
    position: absolute;
    inset: auto 0 -7px;
    height: 3px;
    border-radius: 2px;
    background: var(--lit-face);
  }
  @media (max-width: 59.94em) {
    .key,
    .closed {
      border-radius: 6px;
      font-size: 13px;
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
    .about::after {
      forced-color-adjust: none;
      background: Highlight;
    }
    .closed {
      color: GrayText;
    }
  }
  /* no room for 26 letters beside each other */
  @media (max-width: 39.94em) {
    ol {
      --tall: min(38px, (var(--top-row) - 22px) / 2); /* two rows, and air over the text */
      grid-template-columns: repeat(13, minmax(0, 1fr));
    }
  }
</style>
