<script lang="ts">
  // A button of the page that is a key of the board: it stands in the board's corner, left of Q, or small under the text
  // where the board is hidden or too small to read. It has the look of a closed key; while what it opens is on the screen
  // it is pressed in, in the accent.
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { type Tip, tip } from "./tip";

  let { on, strong = false, small = false, hue, hint, children, ...rest }: HTMLButtonAttributes & {
    /** what it opens is on the screen; none for a button that opens nothing */
    on?: boolean;
    /** the way out of what is on the screen: its sign is in the ink, so it is found at once */
    strong?: boolean;
    /** a small key outside the board, its sign in one row */
    small?: boolean;
    /** the colour of a small key's side; the accent by default */
    hue?: string;
    hint?: Tip;
    children: Snippet;
  } = $props();
</script>

<button type="button" class="key" class:hue={small} style:--c={hue} class:on class:strong class:small aria-pressed={on} use:tip={hint} {...rest}><span class="face"><span class="grid place-items-center gap-1.5 {small ? 'grid-flow-col px-3.5' : ''}">{@render children()}</span></span></button>

<style>
  .key {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: var(--round);
    color: var(--sub);
    --low: calc(100% - var(--lip) - var(--round));
    background: linear-gradient(transparent var(--low), var(--key-side) 0);
    scale: none;
  }
  /* outside the board it is a key of the page, with its side in a colour of its own */
  .small {
    background: linear-gradient(transparent var(--low), var(--open-side) 0);
  }
  .face {
    position: absolute;
    inset: 0 0 var(--lip) 0;
    display: grid;
    place-items: center;
    border-radius: inherit;
    background: var(--key);
    box-shadow: inset 0 1px 0 var(--key-edge);
    transition: translate 120ms var(--ease);
  }
  .key:hover,
  .key.strong {
    color: var(--ink);
  }
  .key:hover .face {
    translate: 0 -2px;
  }
  .key:active .face {
    translate: 0 3px;
  }
  .key.on {
    color: var(--on-key);
    background: none;
  }
  .key.on .face {
    background: var(--color-accent);
    box-shadow: none;
    translate: 0 calc(var(--lip) - 2px);
  }
  @media (forced-colors: active) {
    .face {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
    .key.on .face {
      forced-color-adjust: none;
      background: CanvasText;
      color: Canvas;
    }
  }
</style>
