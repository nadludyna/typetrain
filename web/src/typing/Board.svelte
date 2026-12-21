<script lang="ts">
  // The lower two places of the frame (app.css), the same on every screen: a row over the letters (Learn's words about
  // the letter in work, Practice's word levels, Basics' steps) and the board. The board stands as wide as the text's
  // column and in one place whatever the page shows over it: a round, its result, the stats, a card, the first visit.
  // Hidden, it only fades: its place stays. Which finger types which key is there when asked: the ? key in the board's
  // corner, held under the mouse or the focus, turns the keys into a map of the fingers and shows two hands.
  import type { Snippet } from "svelte";
  import { fly } from "svelte/transition";
  import { ease, ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fit } from "../ui/fit";
  import type { Caps } from "./caps";
  import FingerHands from "./FingerHands.svelte";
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
    /** help: the ? key: not while a letter opens, whose finger is shown */
    help?: boolean;
    /** row: what stands over the letters */
    row?: Snippet;
  } = $props();

  // the map of the fingers, while its key is under the mouse or holds the focus
  let map = $state(false);

  // shown or hidden, the board fades and rises a little; hidden, it leaves the page once it has faded, so a round
  // without it lights no key. Its place stays either way
  const MOVE = { y: 12, duration: ms(150), easing: ease };
</script>

{#if app.layout}
  <div class="relative flex min-h-0 w-full flex-1 flex-col items-center phone:flex-none" data-board>
    <div data-under-board class="flex h-(--row-room) w-full flex-none flex-col justify-end tiny:hidden phone:h-auto phone:pt-6">
      {@render row?.()}
    </div>
    <div class="relative mt-(--kb-gap) min-h-0 w-full flex-1 phone:h-[34vw] phone:flex-none" data-kb-place>
      <!-- out of the flow: the board drawn in the place is never what sizes it -->
      <div class="absolute inset-0 flex items-end justify-center phone:items-start">
        {#if shown}
          <div use:fit class="w-fit flex-none" transition:fly={MOVE}>
            <div class="relative flex">
              <Keyboard layout={app.layout} {caps} {next} {pulse} {map} {space} {calm} {born} {wave} />
              {#if help}
                <button
                  type="button"
                  class="help calm absolute right-0 bottom-0 z-20 grid h-[58px] w-[58px] place-items-center font-mono text-[17px] font-semibold phone:hidden"
                  class:away={calm !== ""}
                  aria-label={T.keyboard.fingers}
                  aria-describedby={map ? "finger-map" : undefined}
                  data-finger-help
                  onpointerenter={() => (map = true)}
                  onpointerleave={() => (map = false)}
                  onfocus={() => (map = true)}
                  onblur={() => (map = false)}>?</button
                >
              {/if}
              {#if map}
                <!-- the hands either side of the space bar, their thumbs toward it -->
                <div id="finger-map" role="tooltip" class="appear pointer-events-none absolute -bottom-1.5 left-[478.5px] z-20 -translate-x-1/2">
                  <FingerHands apart={519} />
                </div>
              {/if}
            </div>
          </div>
        {/if}
      </div>
    </div>
  </div>
{/if}

<style>
  .help {
    border-radius: 13px;
    color: var(--sub);
    background: var(--key);
    box-shadow: inset 0 -6px 0 var(--key-side);
    padding-bottom: 6px;
  }
  .help:is(:hover, :focus-visible) {
    color: var(--ink);
  }
</style>
