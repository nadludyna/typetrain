<script lang="ts">
  // The keyboard of a typing screen, at the bottom of the frame, the same on every screen: as big as the frame lets it
  // be between the room every screen keeps for the text over it (app.css, --above) and for the rail under it
  // (--rail-room), within bounds. So it stands at one size and in one place on a round, its cards and Basics, and the
  // text is what grows with the browser's zoom: the keyboard makes way. Which finger types which key is there when asked, not always: a button on
  // the case's corner, held under the mouse or the focus, turns the keys into a map of the fingers. A phone has no keys
  // to show where they are.
  import type { Snippet } from "svelte";
  import { app } from "../core/state.svelte";
  import { T } from "../core/texts.svelte";
  import { fit } from "../ui/fit";
  import Keyboard from "./Keyboard.svelte";

  let {
    next = "",
    open = null,
    from = "",
    pulse = false,
    below,
  }: { next?: string; open?: Set<string> | null; from?: string; pulse?: boolean; below?: Snippet } = $props();

  let probe: HTMLElement | undefined = $state();
  // the map of the fingers, while its button is under the mouse or holds the focus
  let map = $state(false);
  // the names stand under the keys; a window too low to show them there has them over the keys instead
  let legend = $state<HTMLElement>();
  let up = $state(false);
  $effect(() => {
    up = !!legend && legend.getBoundingClientRect().bottom > window.innerHeight;
  });
  // the fingers left to right as the hands lie, the thumbs after
  const HANDS = [
    ["lp", "lr", "lm", "li"],
    ["ri", "rm", "rr", "rp"],
  ];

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
          width: column.getBoundingClientRect().width,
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
          <div class="relative">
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
              <!-- the names to the colours, under the keys, over the rail while it is asked for: not over the text
                   being typed, unless the window is too low to have them under the keys. Laid out as the hands lie:
                   the left's fingers on the left, the right's on the right, the thumbs (one colour for both) in the
                   middle, as the space bar is -->
              <div
                id="finger-map"
                role="tooltip"
                bind:this={legend}
                class="appear pointer-events-none absolute inset-x-0 {up ? 'bottom-[calc(100%+12px)]' : 'top-[calc(100%+12px)]'} z-20 flex items-center justify-between gap-6 rounded-xl bg-surface px-5 py-3 font-mono text-[13px] whitespace-nowrap text-sub shadow-[0_8px_24px_rgb(0_0_0/.35)]"
              >
                {#each HANDS as fingers, h (h)}
                  {#if h === 1}
                    <p class="flex items-center gap-2">
                      <i class="size-2.5 rounded-full" style:background={app.layout.fingers.th?.color}></i>{T.keyboard.thumbs}
                    </p>
                  {/if}
                  <ul class="grid grid-cols-2 gap-x-6 gap-y-1.5">
                    {#each fingers as f (f)}
                      <li class="flex items-center gap-2">
                        <i class="size-2.5 rounded-full" style:background={app.layout.fingers[f]?.color}></i>{T.fingers[f]}
                      </li>
                    {/each}
                  </ul>
                {/each}
              </div>
            {/if}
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
