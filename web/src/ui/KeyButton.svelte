<script lang="ts">
  // A button of the page that is a key of the board: it stands on a blank plate beside the space bar. It has the look of
  // a closed key and stays pressed in while what it opens is on the screen. While the user types it is a blank key: its
  // sign fades with the rest of the page.
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { app } from "../core/state.svelte";
  import { tip } from "./tip";

  let { on, hint, children, ...rest }: HTMLButtonAttributes & {
    /** what it opens is on the screen; none for a button that opens nothing */
    on?: boolean;
    hint: string;
    children: Snippet;
  } = $props();
</script>

<button type="button" class="key" class:on aria-pressed={on} use:tip={hint} {...rest}><span class="face"><span class="calm grid {app.calm ? 'away' : ''}">{@render children()}</span></span></button>

<style>
  .key {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 12px;
    color: var(--sub);
    background: linear-gradient(transparent 50%, var(--key-side) 50%);
    scale: none !important;
  }
  .face {
    position: absolute;
    inset: 0 0 6px 0;
    display: grid;
    place-items: center;
    border-radius: inherit;
    background: var(--key);
    box-shadow: inset 0 1px 0 var(--key-edge);
    transition: translate 120ms var(--ease);
  }
  .key:hover {
    color: var(--ink);
  }
  .key:hover .face {
    translate: 0 -2px;
  }
  .key:active .face,
  .key.on .face {
    translate: 0 3px;
  }
  .key.on {
    color: var(--accent-text);
  }
  @media (forced-colors: active) {
    .face {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
  }
</style>
