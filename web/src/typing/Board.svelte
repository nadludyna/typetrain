<script lang="ts">
  // The keyboard of a typing screen and the rail under it: the two lower places of the frame (app.css), the same on
  // every screen. The keyboard's place is what the frame leaves under the text's room and over the rail's, and the
  // keyboard is as big as that place lets it be, up to four fifths of its own size: so it stands at one size and in
  // one place on a round, its cards and Basics, and the text is what grows with the browser's zoom. Hidden, it only
  // fades: its place stays, and the text and the rail stay where they stood. Which finger types which key is there
  // when asked, not always: a button on the case's corner, held under the mouse or the focus, turns the keys into a
  // map of the fingers and shows two hands in the same colours. A phone has no keys to show where they are.
  import type { Snippet } from "svelte";
  import { fly } from "svelte/transition";
  import { ease, ms } from "../core/motion";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fit } from "../ui/fit";
  import FingerHands from "./FingerHands.svelte";
  import Keyboard from "./Keyboard.svelte";

  let {
    next = "",
    open = null,
    from = "",
    pulse = false,
    shown = true,
    below,
  }: { next?: string; open?: Set<string> | null; from?: string; pulse?: boolean; shown?: boolean; below?: Snippet } =
    $props();

  // the map of the fingers, while its button is under the mouse or holds the focus
  let map = $state(false);
  // the hands stand under the keys; a window too low to show them there has them over the keys instead
  let legend = $state<HTMLElement>();
  let up = $state(false);
  $effect(() => {
    up = !!legend && legend.getBoundingClientRect().bottom > window.innerHeight;
  });

  // shown or hidden, the keyboard fades and rises a little; hidden, it leaves the page once it has faded, so a round
  // without it lights no key. Its place stays either way
  const MOVE = { y: 12, duration: ms(150), easing: ease };
</script>

{#if app.layout}
  <div class="relative flex min-h-0 w-full flex-1 flex-col items-center phone:flex-none" data-board>
    <!-- the keyboard's place: what is left between the text's room and the rail's, whatever the keyboard draws in it -->
    <div class="relative mt-(--kb-gap) min-h-0 w-full flex-1 phone:hidden" data-kb-place>
      <!-- out of the flow: the keyboard drawn in the place is never what sizes it, else a keyboard drawn big would
           grow its place and stay big -->
      <div class="absolute inset-0 flex items-center justify-center">
      {#if shown}
        <div use:fit class="w-fit flex-none" transition:fly={MOVE}>
          <!-- a flex box, not a line: no room for a line's descenders under the case, which would differ with the font
               round it and give the keyboard another size on another screen -->
          <div class="relative flex">
            <Keyboard layout={app.layout} {next} {open} {from} {pulse} {map} />
            <!-- on the case's corner, out of the keys' way; drawn with the keyboard, so it grows and shrinks with it -->
            <button
              type="button"
              class="absolute -top-2.5 -right-2.5 z-20 grid size-7 place-items-center rounded-full font-mono text-[14px] font-semibold shadow-[0_2px_6px_rgb(0_0_0/.35)] transition-colors {map
                ? 'bg-ink text-paper'
                : 'bg-ghost text-sub hover:text-ink'}"
              aria-label={T.keyboard.fingers}
              aria-describedby={map ? "finger-map" : undefined}
              data-finger-help
              onpointerenter={() => (map = true)}
              onpointerleave={() => (map = false)}
              onfocus={() => (map = true)}
              onblur={() => (map = false)}
            >?</button>
            {#if map}
              <!-- the hands under the keys, over the rail while they are asked for: never over the text being typed,
                   unless the window is too low to have them under the keys -->
              <div
                id="finger-map"
                role="tooltip"
                bind:this={legend}
                class="appear pointer-events-none absolute left-1/2 -translate-x-1/2 {up ? 'bottom-[calc(100%+12px)]' : 'top-[calc(100%+12px)]'} z-20 rounded-2xl bg-surface px-7 py-4 shadow-[0_8px_24px_rgb(0_0_0/.35)]"
              >
                <FingerHands />
              </div>
            {/if}
          </div>
        </div>
      {/if}
      </div>
    </div>
    <!-- under the keys, where you are: the mode's rail, Basics' steps. The same room on every screen, shown or not, so
         the keyboard stands in one place; under the text where a phone has no keys -->
    <div data-under-board class="flex h-(--rail-room) w-full flex-none flex-col pt-(--rail-gap) tiny:hidden phone:h-auto phone:pt-6">
      {@render below?.()}
    </div>
  </div>
{/if}

<style>
  /* every rail's stations on one line in the rail's room, numbers over its letters or not: one without them keeps
     their room empty */
  [data-under-board] :global(.rail:not(.numbered)) {
    padding-top: 16px;
  }
</style>
