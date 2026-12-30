<script lang="ts">
  // The row over Learn's text: the 26 letters in the order they open, each a key. While a round is typed the key of a
  // letter fills up with its finger's colour as its accuracy grows, and is whole in it once the letter is mastered. The one
  // the round is about stands out of the row, in a check the one it opens. A click on an open one makes the rounds about it,
  // and a second click gives the choice back to Learn. While a round is typed nothing can be picked: a pick begins a new
  // round, so a stray click would lose this one.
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
  const about = $derived(fresh || (checkOf(app.learn, app.learnPick) ? letters[open]?.char : undefined) || (letters.some((l) => l.open && l.char === app.learnPick) ? app.learnPick : (app.learn?.focus ?? "")));

  // the row is one stop of the Tab key, and the arrow keys walk it
  let list = $state<HTMLOListElement>();
  let stop = $state("");
  const tabStop = $derived(letters.find((l) => l.open && l.char === (stop || app.learnPick))?.char ?? letters[open - 1]?.char);
  const buttons = () => [...(list?.querySelectorAll("button") ?? [])];
  function walk(e: KeyboardEvent) {
    const all = buttons();
    const from = all.findIndex((b) => b === e.target);
    const to = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: all.length - 1 }[e.key];
    if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    all[to]?.focus();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions (the letters inside take the focus; the handler only moves it) -->
<ol bind:this={list} aria-label={T.letter.openOf(open, letters.length)} onkeydown={walk} data-letters>
  {#each letters as l (l.char)}
    {const mark = $derived(marks.now[l.char] ?? l)}
    {const level = $derived(`${Math.floor(mark.level)}%`)}
    <li class={["hue", { open: l.open, done: l.open && mark.done, about: l.char === about }]} style:--c={app.layout?.fingers[fingerOf(l.char)]?.color}>
      {#if l.open}
        <button type="button" aria-label="{l.char.toUpperCase()} {level}" aria-pressed={l.char === app.learnPick} disabled={app.calm} tabindex={l.char === tabStop ? 0 : -1} {@attach tip(() => level)} onfocus={() => (stop = l.char)} onclick={() => app.pickLetter(l.char)}
          ><i class="fill" style:clip-path="inset({100 - mark.level}% 0 0)"></i><span>{l.char}</span></button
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
  button,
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
  button {
    background: var(--key);
    box-shadow: inset 0 0 0 1px var(--ghost);
    color: var(--ink);
    overflow: hidden;
    transition: translate 120ms var(--ease);
  }
  button > span {
    position: relative;
  }
  .done button {
    color: var(--tint);
  }
  .fill {
    position: absolute;
    inset: 0;
    background: var(--tint-face);
    transition: clip-path 260ms var(--ease);
  }
  button:hover:not(:disabled) {
    translate: 0 -2px;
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
    button,
    .closed {
      border-radius: 6px;
      font-size: 13px;
    }
  }
  @media (forced-colors: active) {
    button {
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
