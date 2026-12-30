<script lang="ts">
  // A message above the board, on a tray as the board's and in the whole place of the text: a headline, a note under it, and
  // at the right end the actions, the first the one to take. They are always in the same places. It takes the keyboard
  // and stays until one of the actions is chosen by its key or with the mouse.
  import type { Snippet } from "svelte";
  import { fingerColor } from "../core/keys";
  import { type Action, cardKeys } from "./cardKeys";

  let { title, letter, children, actions }: {
    title: string;
    /** a letter after the title, in its finger's colour */
    letter?: string;
    children: Snippet;
    actions: Action[];
  } = $props();

  let row = $state<HTMLElement>();
  cardKeys(() => actions, () => row);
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
