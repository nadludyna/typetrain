<script lang="ts">
  // A message above the board, on a tray as the board's and in the whole place of the text, made as the end of Basics: the
  // way on is the larger tile, its key lit, with the headline and, where there is a reason to give, a note. The other way, if there is one, is a quiet tile beside it. It takes the keyboard and stays until one of them is chosen by its key or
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
  <button type="button" class="go" onclick={a.go}><span>{a.label}</span><kbd class={{ "go-key": a === on }}>{a.chip}</kbd></button>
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
    transition: background-color 120ms var(--ease);
  }
  .tile:hover {
    background: var(--key);
  }
  .on {
    flex-grow: 2.6;
  }
  .on:hover .go-key {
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
  }
  .tile:not(.on) kbd {
    padding: 6px 8px;
    border: 1px solid var(--ghost);
    border-radius: 6px;
    color: var(--sub);
    font: 500 12px/1 var(--font-mono);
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
    .tile:not(.on) kbd {
      display: none;
    }
  }
  @container (max-width: 400px) or ((max-width: 520px) and (max-height: 124px)) {
    .on kbd {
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
