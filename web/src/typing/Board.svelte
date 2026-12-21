<script lang="ts">
  // The lower two places of the frame (app.css), the same on every screen: a row over the letters (Learn's words about
  // the letter in work, Practice's word levels, Basics' steps) and the board. The board stands as wide as the text's
  // column and in one place whatever the page shows over it: a round, its result, the stats, a card, the first visit.
  // Hidden, it only fades: its place stays. Which finger types which key is there when asked: the hand on the board's
  // last key turns every key to its finger's colour and names the fingers over their columns, until clicked again.
  import type { Snippet } from "svelte";
  import { fly } from "svelte/transition";
  import { ease, ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fit } from "../ui/fit";
  import { tip } from "../ui/tip";
  import type { Caps } from "./caps";
  import Keyboard from "./Keyboard.svelte";

  let {
    caps,
    next = "",
    pulse = false,
    shown = true,
    space,
    calm = "",
    born = "",
    wave = false,
    help = true,
    row,
  }: {
    caps: Caps;
    next?: string;
    pulse?: boolean;
    shown?: boolean;
    space?: { fill: number; label: string };
    /** calm: a round is typed: the board steps back behind the text; in Learn all but the key to press */
    calm?: "" | "guide" | "all";
    born?: string;
    wave?: boolean;
    /** help: the hand key: not while a letter opens, whose finger is shown */
    help?: boolean;
    /** row: what stands over the letters */
    row?: Snippet;
  } = $props();

  // the map of the fingers, on until its key is clicked again
  let mapped = $state(false);
  const map = $derived(mapped && help);
  // an open hand
  const HAND =
    "M18 11V6a2 2 0 0 0-4 0M14 10V4a2 2 0 0 0-4 0v2M10 10.5V6a2 2 0 0 0-4 0v8M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.9-6-2.3l-3.6-3.6a2 2 0 0 1 2.8-2.9L7 15";

  // shown or hidden, the board fades and rises a little; hidden, it leaves the page once it has faded, so a round
  // without it lights no key. Its place stays either way
  const MOVE = { y: 12, duration: ms(150), easing: ease };
</script>

{#snippet hand()}
  <button
    type="button"
    class="help calm size-full"
    class:on={map}
    class:away={calm !== ""}
    aria-label={T.keyboard.fingers}
    aria-pressed={map}
    use:tip={T.keyboard.fingers}
    data-finger-help
    onclick={() => (mapped = !mapped)}
  >
    <span class="face"
      ><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
        ><path d={HAND} /></svg
      ></span
    >
  </button>
{/snippet}

{#if app.layout}
  <div class="relative flex min-h-0 w-full flex-1 flex-col items-center phone:flex-none" data-board>
    <div
      data-under-board
      class="flex h-(--row-room) w-full flex-none flex-col justify-end tiny:hidden phone:h-auto phone:pt-6 {map ? 'invisible' : ''}"
    >
      {@render row?.()}
    </div>
    <div class="relative mt-(--kb-gap) min-h-0 w-full flex-1 phone:h-[37vw] phone:flex-none" data-kb-place>
      <!-- out of the flow: the board drawn in the place is never what sizes it -->
      <div class="absolute inset-0 flex items-end justify-center phone:items-start">
        {#if shown}
          <div use:fit class="w-fit flex-none" transition:fly={MOVE}>
            <Keyboard layout={app.layout} {caps} {next} {pulse} {map} {space} {calm} {born} {wave} corner={help ? hand : undefined} />
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  /* the hand: a key as the others are, lit while the map is on */
  .help {
    position: relative;
    display: block;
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
  .help:hover {
    color: var(--ink);
  }
  .help:hover .face {
    translate: 0 -2px;
  }
  .help:active .face,
  .help.on .face {
    translate: 0 3px;
  }
  .help.on {
    color: var(--accent-text);
  }
</style>
