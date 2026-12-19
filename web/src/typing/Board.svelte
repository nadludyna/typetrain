<script lang="ts">
  // The keyboard of a typing screen, at the bottom of the frame, the same on every screen: as big as the frame lets it
  // be between the room every screen keeps for the text over it (app.css, --above) and for the rail under it
  // (--rail-room), within bounds. So it
  // stands at one size and in one place on a round, its cards and Basics, and the text is what grows with the
  // browser's zoom: the keyboard makes way. Where the page teaches the keys (Basics, Learn and its cards) the two hands
  // stand beside it, the finger for the next key lit. A phone has no keys to show where they are.
  import type { Snippet } from "svelte";
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import Hand from "./Hand.svelte";
  import Keyboard from "./Keyboard.svelte";

  let {
    next = "",
    open = null,
    from = "",
    pulse = false,
    hand = true,
    below,
  }: { next?: string; open?: Set<string> | null; from?: string; pulse?: boolean; hand?: boolean; below?: Snippet } = $props();

  let probe: HTMLElement | undefined = $state();
  // the finger that types the next key, lit on its hand: the space bar's is the thumb
  const finger = $derived(next === " " ? "th" : (app.layout?.rows.flat().find((k) => k.char === next)?.finger ?? ""));

  /** room: the frame under the room kept for the text, in the screen's pixels (the page round it may be zoomed); as
   * wide as the column the frame stands in */
  function room(frame: Element, above: HTMLElement) {
    const column = frame.parentElement ?? frame;
    return {
      box: () => {
        const f = frame.getBoundingClientRect();
        // the frame grows to what it holds, past its own height and past the window (a card, a keyboard drawn too
        // big a moment ago): the room is the frame as tall as it may be, less what the page runs past the window,
        // not what the keyboard took last, or the keyboard would only ever step down a little at a time
        const most = Number.parseFloat(getComputedStyle(frame).maxHeight);
        // the page's zoom round the frame, as the browser keeps it: a box over its whole-pixel offsetHeight is a fraction off
        const scale = frame.currentCSSZoom || (frame instanceof HTMLElement && frame.offsetHeight ? f.height / frame.offsetHeight : 1);
        // scrollHeight is whole pixels, rounded up: a page a fraction of a pixel past the window reads one over
        const over = Math.max(0, document.documentElement.scrollHeight - window.innerHeight - 1);
        const height = Math.min(f.height - over, Number.isFinite(most) ? most * scale : Number.POSITIVE_INFINITY);
        // a text taller than the room kept for it (a card's, at a big zoom) takes what it needs: the keyboard makes
        // way rather than push the page past the window
        const wrap = above.parentElement;
        const prev = wrap?.previousElementSibling;
        const gap = wrap?.parentElement ? Number.parseFloat(getComputedStyle(wrap.parentElement).rowGap) || 0 : 0;
        // what the text holds, not its box: the box stretches over the room the keyboard leaves it
        const held = prev ? [...prev.children].map((c) => c.getBoundingClientRect()).filter((r) => r.height) : [];
        const taken = prev && held.length
          ? prev.getBoundingClientRect().top - f.top + Math.max(...held.map((r) => r.bottom)) - Math.min(...held.map((r) => r.top)) + gap * scale
          : 0;
        return {
          // the hands stand out beside the column the text stands in, within the window's edges
          width: Math.max(column.getBoundingClientRect().width, document.documentElement.clientWidth - 64),
          height: Math.max(0, height - Math.max(above.getBoundingClientRect().height, taken) - (wrap?.querySelector("[data-under-board]")?.getBoundingClientRect().height ?? 0)),
        };
      },
      from: [frame, column, above],
    };
  }
</script>

{#if app.layout}
  <div class="relative mt-auto flex w-full flex-none flex-col items-center" data-board>
    <!-- the room kept over the keyboard, measured where its numbers are resolved: in this frame, at its zoom -->
    <span bind:this={probe} aria-hidden="true" class="pointer-events-none invisible absolute top-0 left-0 h-(--above) w-0"></span>
    {#if probe}
      {@const frame = probe.closest("[data-frame]")}
      {#if frame}
        <div use:fit={room(frame, probe)} class="w-fit flex-none phone:hidden">
          <div class="flex items-center gap-10">
            <!-- the hands keep their room where they are not shown (Practice), so the keyboard stands at one size and in
                 one place on every screen -->
            <div class="w-[170px] flex-none" class:invisible={!hand}><Hand side="left" {finger} /></div>
            <Keyboard layout={app.layout} {next} {open} {from} {pulse} />
            <div class="w-[170px] flex-none" class:invisible={!hand}><Hand side="right" {finger} /></div>
          </div>
        </div>
      {/if}
    {/if}
    <!-- under the keys, where you are: the mode's rail, Basics' steps. The same room on every screen, shown or not, so
         the keyboard stands in one place; under the text where a phone has no keys -->
    <div data-under-board class="flex w-full flex-none flex-col justify-end tiny:hidden phone:h-auto! phone:pt-6" style:height="var(--rail-room)">
      {@render below?.()}
    </div>
  </div>
{/if}
