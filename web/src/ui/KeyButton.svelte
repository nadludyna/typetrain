<script lang="ts">
  // A button of the page that is a key of the board, on its bottom row. It has the look of a closed key.
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { type Tip, tip } from "./tip";

  let { strong = false, hint, children, ...rest }: HTMLButtonAttributes & {
    /** what it shows is on the screen: its sign is in the ink */
    strong?: boolean;
    hint?: Tip;
    children: Snippet;
  } = $props();
</script>

<button type="button" class={["key", { strong }]} {@attach tip(() => hint)} {...rest}><span class="face"><span class="grid place-items-center gap-1.5">{@render children()}</span></span></button>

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
  @media (forced-colors: active) {
    .face {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
  }
</style>
