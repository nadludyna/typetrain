<script lang="ts">
  // A message above the board, on a tray as the board's and in the whole place of the text, made as the end of Basics: the
  // way on is a tile outlined in the accent, with the headline and, where there is a reason to give, a note. The other way, if there is one, is a quiet tile beside it. It takes the keyboard and stays until one of them is chosen by its key or
  // with the mouse.
  import type { Snippet } from "svelte";
  import { type Action, cardKeys } from "./cardKeys";

  let { title, children, actions }: {
    title: string;
    children?: Snippet;
    /** the way on, and the other one */
    actions: [Action, Action?];
  } = $props();

  let card = $state<HTMLElement>();
  const [on, other] = $derived(actions);
  cardKeys(() => actions.filter((a) => !!a), () => card);
</script>

{#snippet way(a: Action)}
  <button type="button" class="go" onclick={a.go}><span>{a.label}</span><kbd>{a.chip}</kbd></button>
{/snippet}

<div bind:this={card} class="card tray" role="status">
  <div class="tile on">
    <h2>{title}</h2>
    {#if children}<p class="note">{@render children()}</p>{/if}
    {@render way(on)}
  </div>
  {#if other}<div class="tile">{@render way(other)}</div>{/if}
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
    .go {
      font-size: 17px;
      line-height: 22px;
    }
  }
  @container (max-height: 124px) {
    .tile {
      padding: 4px 14px;
      justify-content: center;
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
