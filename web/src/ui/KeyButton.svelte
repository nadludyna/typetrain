<script lang="ts">
  // A button of the page that is a key of the board: it stands on a plate beside the letters or the space bar. It has the
  // look of a closed key and stays pressed in while what it opens is on the screen. While the user types it is a blank
  // key: its sign fades with the rest of the page.
  import type { Snippet } from "svelte";
  import type { HTMLButtonAttributes } from "svelte/elements";
  import { app } from "../core/state.svelte";
  import { type Tip, tip } from "./tip";

  let { on, now = false, strong = false, small = false, hint, children, ...rest }: HTMLButtonAttributes & {
    /** what it opens is on the screen; none for a button that opens nothing */
    on?: boolean;
    /** the key to press now, lit and with the accent ring as a letter is (ui/Cap.svelte) */
    now?: boolean;
    /** the way out of what is on the screen: its sign is in the ink, so it is found at once */
    strong?: boolean;
    /** a small key outside the board, its sign in one row */
    small?: boolean;
    hint?: Tip;
    children: Snippet;
  } = $props();
</script>

<button type="button" class="key" class:on class:now class:strong class:small aria-pressed={on} use:tip={hint} {...rest}><span class="face"><span class="calm grid place-items-center gap-1.5 {small ? 'grid-flow-col px-3.5' : ''} {app.calm ? 'away' : ''}">{@render children()}</span></span></button>

<style>
  .key {
    --lip: 6px;
    --round: 12px;
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: var(--round);
    color: var(--sub);
    background: linear-gradient(transparent 50%, var(--key-side) 50%);
    scale: none !important;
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
  .key.small {
    --lip: 4px;
    --round: 9px;
  }
  .key:hover,
  .key.strong {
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
  .key.now {
    --key-side: var(--lit-side);
    color: var(--on-key);
  }
  .key.now .face {
    background: var(--lit);
    translate: 0 2px;
  }
  .key.now::before {
    content: "";
    position: absolute;
    inset: -4px;
    border-radius: calc(var(--round) + 4px);
    border: 3px solid var(--accent-text);
    pointer-events: none;
  }
  @media (forced-colors: active) {
    .face {
      outline: 1px solid CanvasText;
      outline-offset: -1px;
    }
  }
</style>
