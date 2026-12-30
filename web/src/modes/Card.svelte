<script module lang="ts">
  export interface Action {
    /** the keys that do it, as KeyboardEvent.key; a letter in lower case */
    keys: string[];
    /** the key the button names */
    chip: string;
    label: string;
    go: () => void;
  }
</script>

<script lang="ts">
  // A message above the board, on a tray as the board's and in the whole place of the text: a headline, a note under it, and
  // at the right end the actions, the first the one to take. They are always in the same places. It takes the keyboard
  // and stays until one of the actions is chosen by its key or with the mouse.
  import type { Snippet } from "svelte";
  import { fingerColor, letterOf } from "../core/keys";
  import { layer, Rank } from "../core/route.svelte";

  let { title, letter, children, actions }: {
    title: string;
    /** a letter after the title, in its finger's colour */
    letter?: string;
    children: Snippet;
    actions: Action[];
  } = $props();

  // The card opens while the user may still be typing the round before it. No key acts until the card has been open for
  // this long, and as long after the last typed character that means nothing here.
  const QUIET_MS = 500;
  let actsFrom = performance.now() + QUIET_MS;

  let row = $state<HTMLElement>();

  function onKey(e: KeyboardEvent) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Tab") {
      // into the card, wherever the focus was: Tab is also the key for a new round, so it comes here out of habit, and
      // the Enter after it must not press what the page has next
      e.preventDefault();
      row?.querySelector("button")?.focus();
      return;
    }
    const char = e.key.length === 1;
    const key = char ? letterOf(e).toLowerCase() : e.key;
    const action = actions.find((a) => a.keys.includes(key));
    if (!action && !char) return; // the browser's own key
    e.preventDefault();
    if (!action) {
      actsFrom = Math.max(actsFrom, e.timeStamp + QUIET_MS);
      // typing goes on: the next Space must not press the button Tab came to
      if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    } else if (!e.repeat && e.timeStamp >= actsFrom) action.go();
  }
  layer(Rank.card, onKey);
</script>

<div class="card tray" role="status">
  <h2 class="headline">{title}{#if letter}{" "}<span class="finger-text uppercase" style:--finger={fingerColor(letter)}>{letter}</span>{/if}</h2>
  <div class="note text-pretty">{@render children()}</div>
  <div bind:this={row} class="row text-[16px] leading-6 font-medium text-sub">
    {#each actions as a, i (a.chip)}
      <button type="button" class="flex items-center gap-2 rounded-lg py-1.5 {i ? 'ctl px-2' : 'chosen pr-3.5 pl-2'}" onclick={a.go}><kbd class="kbd">{a.chip}</kbd>{a.label}</button>
    {/each}
  </div>
</div>

<style>
  .card {
    display: grid;
    width: 100%;
    height: 100%;
    grid-template-columns: 1fr auto;
    align-content: center;
    align-items: center;
    column-gap: 32px;
    padding: 20px 32px;
  }
  .row {
    display: flex;
    grid-area: 1 / 2 / span 2;
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }
  @media (max-height: 44.99em), (max-width: 47.94em) {
    .card {
      padding: 12px 24px;
    }
  }
  @media (max-height: 32.99em) {
    .card {
      padding: 6px 20px;
    }
    .row {
      gap: 2px;
    }
  }
  /* a narrow window: the actions under the words */
  @media (max-width: 39.94em) {
    .card {
      grid-template-columns: 1fr;
    }
    .row {
      grid-area: auto;
      flex-flow: row wrap;
      margin-top: 6px;
    }
  }
</style>
