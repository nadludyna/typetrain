<script lang="ts">
  // The way through Learn: the 26 letters in the order they open, the open ones bright. Around the next one is a ring that
  // closes lesson by lesson; when it is whole, the letter opens. How well an open letter is known, its tip says. A click on
  // one makes the lessons lean on it, and a second click gives the choice back to Learn. While a lesson is typed nothing can
  // be picked: a pick begins a new lesson, so a stray click would lose this one.
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Ring from "../ui/Ring.svelte";
  import { tip } from "../ui/tip";
  import { toNext } from "./learn";

  let { fresh }: { fresh: string } = $props();

  const letters = $derived(app.learn?.letters ?? []);
  const open = $derived(app.learn?.unlocked ?? 0);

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

<div class="way">
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions (the letters inside take the focus; the handler only moves it) -->
  <ol bind:this={list} aria-label={T.letter.openOf(open, letters.length)} onkeydown={walk}>
    {#each letters as l, i (l.char)}
      {@const level = l.open && l.count ? `${Math.floor(l.level)}%` : ""}
      <li class:open={l.open} class:fresh={l.char === fresh} aria-current={i === open ? "step" : undefined}>
        {#if l.open}
          <button type="button" aria-label={[l.char.toUpperCase(), level].filter(Boolean).join(" ")} aria-pressed={l.char === app.learnPick} disabled={app.calm} tabindex={l.char === tabStop ? 0 : -1} use:tip={level || undefined} onfocus={() => (stop = l.char)} onclick={() => app.pickLetter(l.char)}>{l.char}</button>
        {:else}<span class="closed">{#if i === open && app.learn}<Ring way={toNext(app.learn)} />{/if}{l.char}</span>{/if}
      </li>
    {/each}
  </ol>
  <span class="count" aria-hidden="true">{open} / {letters.length}</span>
</div>

<style>
  .way {
    --disc: 32px;
    display: flex;
    align-items: center;
    gap: 16px;
  }
  /* the first letter stands on the edge of the text: its disc, which only the pointer or the ring shows, reaches over it */
  ol {
    display: flex;
    flex: 1;
    justify-content: space-between;
    margin-left: calc((11px - var(--disc)) / 2);
  }
  li {
    display: grid;
    width: 0;
    flex: 0 1 var(--disc);
    align-items: center;
    justify-items: center;
  }
  button,
  .closed {
    position: relative;
    display: grid;
    width: var(--disc);
    height: var(--disc);
    place-items: center;
    border-radius: 50%;
    color: var(--off);
    font: 500 16px/1 var(--font-ui);
    text-transform: uppercase;
    transition: background-color 120ms var(--ease);
  }
  /* no wider than its place in the row: a click between two letters is on one of them */
  button {
    width: min(100%, var(--disc));
    height: auto;
    aspect-ratio: 1;
  }
  .open button {
    color: var(--ink);
  }
  li[aria-current] {
    z-index: 1; /* the ring over the discs beside it */
  }
  li[aria-current] .closed {
    color: var(--sub);
    font-weight: 600;
  }
  /* the ring has closed: the letter is open */
  .fresh button {
    background: var(--progress);
    color: var(--paper);
    font-weight: 600;
  }
  li:not(.fresh) button:hover:not(:disabled),
  /* picked by hand */
  button[aria-pressed="true"] {
    background: var(--ghost);
  }
  .count {
    flex: none;
    color: var(--sub);
    font: 500 15px/20px var(--font-ui);
    font-variant-numeric: tabular-nums;
  }
  @media (max-width: 59.94em) {
    .way {
      --disc: 26px;
      min-height: 30px;
    }
    button,
    .closed {
      font-size: 14px;
    }
  }
  @media (forced-colors: active) {
    .fresh button,
    button[aria-pressed="true"] {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
    .closed {
      color: GrayText;
    }
  }
  /* no room for 26 letters beside each other */
  @media (max-width: 39.94em) {
    ol {
      display: grid;
      grid-template-columns: repeat(13, minmax(0, 1fr));
      gap: 6px 0;
      margin-left: 0;
    }
    li {
      width: auto;
    }
    .count {
      display: none;
    }
  }
</style>
