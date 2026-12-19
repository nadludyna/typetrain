<script lang="ts">
  // The keyboard of a typing screen, at the bottom of the frame, the same on every screen: as big as the frame lets it
  // be under the room every screen keeps for the text and the rail over it (app.css, --above), within bounds. So it
  // stands at one size and in one place on a round, its cards and Basics, and the text is what grows with the
  // browser's zoom: the keyboard makes way. Where the page teaches the keys (Basics, Learn and its cards) a hand lies
  // on the board with its finger on the next key. A phone has no keys to show where they are.
  import { app } from "../core/state.svelte";
  import { fit } from "../ui/fit";
  import HandOnKeys from "./HandOnKeys.svelte";
  import Keyboard from "./Keyboard.svelte";

  let {
    next = "",
    open = null,
    from = "",
    pulse = false,
    hand = true,
  }: { next?: string; open?: Set<string> | null; from?: string; pulse?: boolean; hand?: boolean } = $props();

  let probe: HTMLElement | undefined = $state();
  let board = $state<HTMLElement>();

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
        const over = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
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
          height: Math.max(0, height - Math.max(above.getBoundingClientRect().height, taken)),
        };
      },
      from: [frame, column, above],
    };
  }
</script>

{#if app.layout}
  <div class="relative mt-auto flex w-full flex-none justify-center phone:hidden" data-board>
    <!-- the room kept over the keyboard, measured where its numbers are resolved: in this frame, at its zoom -->
    <span bind:this={probe} aria-hidden="true" class="pointer-events-none invisible absolute top-0 left-0 h-(--above) w-0"></span>
    {#if probe}
      {@const frame = probe.closest("[data-frame]")}
      {#if frame}
        <div use:fit={room(frame, probe)} class="w-fit flex-none">
          <div bind:this={board} class="relative">
            <Keyboard layout={app.layout} {next} {open} {from} {pulse} />
            {#if hand}<HandOnKeys {board} target={next} />{/if}
          </div>
        </div>
      {/if}
    {/if}
  </div>
{/if}
