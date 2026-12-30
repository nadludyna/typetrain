<script lang="ts">
  // A message above the board, on a tray as the board's and in the whole place of the text, made as the end of Basics: the
  // way on is a tile outlined in the accent, with the headline, a note and, for a new letter, its first words. The other way,
  // if there is one, is a quiet tile beside it. It takes the keyboard and stays until one of them is chosen by its key or
  // with the mouse.
  import type { Snippet } from "svelte";
  import { fingerColor } from "../core/keys";
  import { type Action, cardKeys } from "./cardKeys";
  import { inkOf } from "./learn";

  let { title, letter = "", words = [], children, actions }: {
    title: string;
    /** a letter after the title, in its finger's colour */
    letter?: string;
    /** words that have the letter, as they will stand in the text */
    words?: string[];
    children: Snippet;
    /** the way on, and the other one */
    actions: [Action, Action?];
  } = $props();

  let card = $state<HTMLElement>();
  const [on, other] = $derived(actions);
  cardKeys(() => actions.filter((a) => !!a), () => card);
</script>

{#snippet way(a: Action, seen: boolean)}
  <button type="button" class="go" onclick={a.go}><span class={{ "sr-only": !seen }}>{a.label}</span><kbd>{a.chip}</kbd></button>
{/snippet}

<div bind:this={card} class="card tray" role="status">
  <div class="tile on">
    <h2>{title}{#if letter}{" "}<span class="finger-text uppercase" style:--finger={fingerColor(letter)}>{letter}</span>{/if}</h2>
    <p class="note">{@render children()}</p>
    {#if words.length}
      <p class="words" style:--ink-letter={inkOf(letter)}>{#each words as word (word)}{" "}<span>{#each word.split(letter) as part, i (i)}{#if i}<b>{letter}</b>{/if}{part}{/each}</span>{/each}</p>
    {/if}
    {@render way(on, !words.length)}
  </div>
  {#if other}<div class="tile">{@render way(other, true)}</div>{/if}
</div>

<style>
  .card {
    display: flex;
    width: 100%;
    height: 100%;
    gap: 12px;
    padding: 12px 12px 16px;
    container-type: size;
  }
  .tile {
    position: relative;
    display: flex;
    flex: 1 1 0;
    min-width: 0;
    flex-direction: column;
    padding: 20px 24px 18px;
    border-radius: var(--round);
    background: color-mix(in srgb, var(--key) 45%, transparent);
    color: var(--sub);
    transition:
      translate 120ms var(--ease),
      background-color 120ms var(--ease);
  }
  .tile:hover {
    background: var(--key);
  }
  /* the one thing to do next: the only raised key here */
  .on {
    flex-grow: 2.6;
    background: var(--key);
    box-shadow:
      inset 0 0 0 1.5px color-mix(in srgb, var(--accent-line) 78%, transparent),
      0 4px 0 var(--key-side);
  }
  .on:hover {
    translate: 0 -2px;
  }
  h2 {
    color: var(--ink);
    font-size: 26px;
    font-weight: 600;
    letter-spacing: -0.01em;
    line-height: 32px;
  }
  .note {
    margin-top: 2px;
    font: 500 15px/20px var(--font-ui);
  }
  /* whole lines only: the words of a line with no room are not seen */
  .words {
    max-height: 84px;
    margin-top: auto;
    padding-right: 60px;
    overflow: hidden;
    color: var(--ink);
    font: 500 27px/42px var(--font-mono);
    text-wrap: balance;
  }
  b {
    color: var(--ink-letter);
    font-weight: inherit;
  }
  .go {
    display: flex;
    margin-top: auto;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    color: var(--ink);
    font-size: 20px;
    font-weight: 600;
    line-height: 28px;
    text-align: left;
  }
  .tile:not(.on) .go {
    color: var(--sub);
    font-size: 17px;
  }
  /* the whole tile is the button */
  .go::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
  }
  .go:focus-visible {
    outline: none;
  }
  .go:focus-visible::after {
    outline: 2px solid var(--accent-line);
    outline-offset: 3px;
  }
  /* the key alone, beside the last line of the words */
  .words + .go {
    height: 0;
    margin: 0;
    justify-content: flex-end;
  }
  .words + .go kbd {
    translate: 0 -20px;
  }
  kbd {
    flex: none;
    padding: 4px 6px;
    border: 1px solid color-mix(in srgb, var(--accent-line) 42%, transparent);
    border-radius: 6px;
    background: color-mix(in srgb, var(--accent-line) 12%, transparent);
    color: var(--accent-text);
    font: 500 12px/1 var(--font-mono);
  }
  .tile:not(.on) kbd {
    border-color: var(--ghost);
    background: none;
    color: var(--sub);
  }
  @container (max-height: 190px) {
    .tile {
      padding: 10px 18px;
    }
    h2 {
      font-size: 22px;
      line-height: 28px;
    }
    .words {
      max-height: 30px;
      font-size: 19px;
      line-height: 30px;
    }
    .go {
      font-size: 17px;
      line-height: 22px;
    }
    .words + .go kbd {
      translate: 0 -15px;
    }
  }
  @container (max-height: 124px) {
    .tile {
      padding: 4px 14px;
      justify-content: center;
    }
    .words {
      display: none;
    }
    h2 {
      font-size: 18px;
      line-height: 22px;
    }
    .note {
      margin: 0;
      font-size: 13px;
      line-height: 16px;
    }
    .go {
      margin-top: 0;
      font-size: 15px;
      line-height: 20px;
    }
  }
  @container (max-width: 520px) {
    .tile {
      padding-inline: 16px;
    }
    h2 {
      font-size: 20px;
      line-height: 24px;
    }
    .words {
      padding-right: 0;
      font-size: 17px;
    }
    kbd {
      display: none;
    }
  }
  @media (forced-colors: active) {
    .on {
      outline: 2px solid Highlight;
    }
    .tile {
      border: 1px solid CanvasText;
    }
  }
</style>
