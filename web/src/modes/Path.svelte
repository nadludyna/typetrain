<script lang="ts">
  // The row over Learn's text. The way through it: the 26 letters in the order they open, the open ones bright. A
  // letter's accuracy is in its tip, and under the text while it is not mastered (Marks.svelte). A click on an open one makes the rounds lean on it, and a second click gives the choice back to Learn. At the end of the row, how many
  // words a round has. While one is typed nothing can be picked: a pick begins a new round, so a stray click would lose
  // this one.
  import { fingerOf } from "../core/keys";
  import { app, RUNS } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import Option from "../ui/Option.svelte";
  import { tip } from "../ui/tip";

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
    {#each letters as l (l.char)}
      {const level = $derived(l.open && l.count ? `${Math.floor(l.level)}%` : "")}
      <li class={["hue", { open: l.open, fresh: l.char === fresh }]} style:--c={app.layout?.fingers[fingerOf(l.char)]?.color}>
        {#if l.open}
          <button type="button" aria-label={[l.char.toUpperCase(), level].filter(Boolean).join(" ")} aria-pressed={l.char === app.learnPick} disabled={app.calm} tabindex={l.char === tabStop ? 0 : -1} {@attach tip(() => level || undefined)} onfocus={() => (stop = l.char)} onclick={() => app.pickLetter(l.char)}>{l.char}</button>
        {:else}<span class="closed">{l.char}</span>{/if}
      </li>
    {/each}
  </ol>
  <div class={["runs", { away: app.calm }]} role="radiogroup" aria-label={T.settings.round} aria-disabled={app.calm}>
    {#each RUNS as n (n)}
      <Option group="run" value={`${n}`} label={`${n}`} name={T.round.words(n)} on={n === app.run} pick={() => app.setRun(n)} />
    {/each}
    <span class="unit" aria-hidden="true">{T.round.unit(60)}</span>
  </div>
</div>

<style>
  .way {
    --disc: 32px;
    display: flex;
    align-items: center;
    gap: 28px;
  }
  /* the first letter stands on the edge of the text: its disc, which only the pointer shows, reaches over it */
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
  /* it has just opened: wears its own finger's colour */
  .fresh button {
    background: var(--lit-face);
    color: var(--on-key);
    font-weight: 700;
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--lit-face) 20%, transparent);
  }
  li:not(.fresh) button:hover:not(:disabled),
  /* picked by hand */
  button[aria-pressed="true"] {
    background: var(--ghost);
  }
  .runs {
    display: flex;
    flex: none;
    align-items: center;
    margin-right: -5px; /* the last word ends on the edge of the text */
    gap: 2px;
    transition: opacity 300ms var(--ease);
  }
  .away {
    opacity: 0.3;
  }
  .unit {
    padding-inline: 5px;
    color: var(--faint);
    font-size: 15px;
    font-weight: 500;
    line-height: 20px;
  }
  @media (max-width: 59.94em) {
    .way {
      --disc: 26px;
      min-height: 30px;
      gap: 14px;
    }
    .unit {
      padding-inline: 3px;
      font-size: 14px;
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
    .runs {
      display: none;
    }
  }
</style>
